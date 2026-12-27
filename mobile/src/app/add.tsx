import { L , pick } from "@/lib/tr";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";

import { api, type ExtractedBill } from "@/lib/api";
import { addDays, shortDate, today } from "@/lib/dates";
import { CATEGORY, CYCLE, t } from "@/lib/i18n";
import { getHome, newId, upsertBill, useHome } from "@/lib/store";
import type { Bill, BillCycle, Category } from "@/lib/types";
import { useVoice } from "@/lib/useVoice";
import { Button, Chip, Eyebrow, inputStyle, tap } from "@/ui/kit";
import { C, R, S, T } from "@/ui/theme";
import { SymbolView } from "expo-symbols";
import { sym } from "@/ui/icons";


type Draft = Omit<Bill, "id" | "history" | "paid" | "source"> & { id?: string };

const blank = (): Draft => ({
  name: "",
  category: "other",
  subscription: false,
  amount: 0,
  cycle: "monthly",
  nextDue: addDays(today(), 7),
  autoRenew: false,
});

const SUB_CATS: Category[] = ["ott", "music"];

function fromExtracted(x: ExtractedBill): Draft {
  const d = blank();
  const category = x.category && x.category in CATEGORY ? x.category : d.category;
  const subscription = x.subscription ?? SUB_CATS.includes(category);
  return {
    ...d,
    name: x.name?.trim() || d.name,
    category,
    amount: x.amount && x.amount > 0 ? x.amount : d.amount,
    cycle: x.cycle && x.cycle in CYCLE ? x.cycle : category === "electricity" ? "bimonthly" : d.cycle,
    nextDue: x.nextDue && /^\d{4}-\d{2}-\d{2}$/.test(x.nextDue) ? x.nextDue : d.nextDue,
    subscription,
    autoRenew: x.autoRenew ?? subscription,
    lateFee: x.lateFee ?? undefined,
  };
}

export default function AddSheet() {
  const { lang } = useHome();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = id ? getHome().bills.find((b) => b.id === id) : undefined;
  const [draft, setDraft] = useState<Draft | null>(existing ?? null);
  const [source, setSource] = useState<Bill["source"]>(existing?.source ?? "typed");
  const [busy, setBusy] = useState<null | "photo" | "voice">(null);
  const voice = useVoice();

  const fail = (e: unknown) => Alert.alert("", (e as Error).message === "mic_denied" ? (L(lang, "மைக் அனுமதி தேவை.", "Microphone permission is needed.")) : (e as Error).message);

  const photo = async (camera: boolean) => {
    try {
      if (camera) {
        const p = await ImagePicker.requestCameraPermissionsAsync();
        if (!p.granted) return Alert.alert("", L(lang, "கேமரா அனுமதி தேவை.", "Camera permission is needed."));
      }
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.6 };
      const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (res.canceled) return;
      setBusy("photo");
      const { bill } = await api.extractBill(res.assets[0].uri);
      setSource("photo");
      setDraft(fromExtracted(bill));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const toggleVoice = async () => {
    try {
      if (voice.phaseNow() === "starting") return;
      if (voice.phaseNow() === "idle") return await voice.start();
      const uri = await voice.stop();
      if (!uri) return;
      setBusy("voice");
      const r = await api.listen(uri, "bill", { lang });
      setSource("voice");
      setDraft(fromExtracted(r.bill ?? {}));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const save = () => {
    if (!draft) return;
    if (!draft.name.trim() || !(draft.amount > 0)) {
      Alert.alert("", L(lang, "பெயரும் தொகையும் தேவை.", "A name and an amount are needed."));
      return;
    }
    upsertBill({ ...existing, history: existing?.history ?? [], paid: existing?.paid ?? false, source, ...draft, needsReview: false, id: draft.id ?? existing?.id ?? newId() });
    router.back();
  };

  if (!draft) {
    return (
      <View style={{ flex: 1, padding: S.page, paddingTop: 26, gap: S.gap }}>
        <Text style={T.title}>{t(lang, "addBill")}</Text>
        <Way icon="camera.fill" title={t(lang, "photo")} hint={t(lang, "photoHint")} busy={busy === "photo"} onPress={() => photo(true)} />
        <Way icon="photo.on.rectangle" title={t(lang, "gallery")} hint={t(lang, "photoHint")} onPress={() => photo(false)} />
        <Way
          icon={voice.recording ? "stop.fill" : "mic.fill"}
          title={voice.recording ? `${t(lang, "stop")} · ${voice.seconds}s` : t(lang, "speak")}
          hint={t(lang, "speakHint")}
          live={voice.recording}
          busy={busy === "voice"}
          onPress={toggleVoice}
        />
        <Way icon="keyboard" title={t(lang, "type")} hint="" onPress={() => setDraft(blank())} />
      </View>
    );
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: S.page, paddingTop: 26, paddingBottom: 60, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Text style={T.title}>{existing ? existing.name : t(lang, "addBill")}</Text>
        {source !== "typed" && !existing ? (
          <Text style={T.small}>{L(lang, "Sarvam படித்தது இது. சரிபார்த்து சேமியுங்கள்.", "Sarvam read this. Check it, then save.")}</Text>
        ) : null}

        <Field label={t(lang, "name")}>
          <TextInput value={draft.name} onChangeText={(v) => set("name", v)} style={inputStyle} placeholder="Netflix, TNEB, Jio…" placeholderTextColor={C.faint} />
        </Field>

        <Field label={t(lang, "amount")}>
          <TextInput
            value={draft.amount ? String(draft.amount) : ""}
            onChangeText={(v) => set("amount", Number(v.replace(/[^\d.]/g, "")) || 0)}
            keyboardType="decimal-pad"
            style={[inputStyle, { fontSize: 28, fontWeight: "300" }]}
            placeholder="0"
            placeholderTextColor={C.faint}
          />
        </Field>

        <Field label={t(lang, "due")}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Step label="−" onPress={() => set("nextDue", addDays(draft.nextDue, -1))} />
            <View style={[inputStyle, { flex: 1, justifyContent: "center", alignItems: "center" }]}>
              <Text style={{ fontSize: 20, color: C.text, fontWeight: "500" }}>{shortDate(draft.nextDue, lang)} {draft.nextDue.slice(0, 4)}</Text>
            </View>
            <Step label="+" onPress={() => set("nextDue", addDays(draft.nextDue, 1))} />
            <Step label="+7" onPress={() => set("nextDue", addDays(draft.nextDue, 7))} />
          </View>
        </Field>

        <Field label={t(lang, "category")}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {(Object.keys(CATEGORY) as Category[]).map((c) => (
              <Chip
                key={c}
                label={pick(CATEGORY[c], lang)}
                on={draft.category === c}
                onPress={() => setDraft((d) => (d ? { ...d, category: c, subscription: SUB_CATS.includes(c) || d.subscription, autoRenew: SUB_CATS.includes(c) || d.autoRenew } : d))}
              />
            ))}
          </View>
        </Field>

        <Field label={t(lang, "howOften")}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {(Object.keys(CYCLE) as BillCycle[]).map((c) => (
              <Chip key={c} label={pick(CYCLE[c], lang)} on={draft.cycle === c} onPress={() => set("cycle", c)} />
            ))}
          </View>
        </Field>

        <Toggle label={t(lang, "isSub")} value={draft.subscription} onChange={(v) => setDraft((d) => (d ? { ...d, subscription: v, autoRenew: v } : d))} />
        {draft.subscription ? (
          <Toggle label={t(lang, "isTrial")} value={!!draft.trial} onChange={(v) => set("trial", v)} />
        ) : (
          <Field label={t(lang, "lateFee")}>
            <TextInput
              value={draft.lateFee ? String(draft.lateFee) : ""}
              onChangeText={(v) => set("lateFee", Number(v.replace(/[^\d]/g, "")) || undefined)}
              keyboardType="number-pad"
              style={inputStyle}
              placeholder="0"
              placeholderTextColor={C.faint}
            />
          </Field>
        )}

        <Button kind="primary" icon="checkmark" label={t(lang, "save")} onPress={save} style={{ marginTop: 8 }} />
        <Button kind="ghost" label={t(lang, "cancel")} onPress={() => router.back()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Way({ icon, title, hint, onPress, busy, live }: { icon: string; title: string; hint: string; onPress: () => void; busy?: boolean; live?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      disabled={busy}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 16,
        padding: 16,
        minHeight: 76,
        borderRadius: R.card,
        backgroundColor: live ? C.text : C.card2,
        opacity: pressed || busy ? 0.7 : 1,
      })}>
      <View style={{ width: 46, height: 46, borderRadius: 46, backgroundColor: live ? C.bg : C.bg, alignItems: "center", justifyContent: "center" }}>
        <SymbolView name={sym(icon)} tintColor={live ? C.late : C.text} size={22} fallback={null} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[T.label, live && { color: C.bg }]}>{busy ? "…" : title}</Text>
        {hint ? <Text style={[T.small, live && { color: C.card2 }]}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Eyebrow>{label}</Eyebrow>
      {children}
    </View>
  );
}

function Step({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ width: 54, height: 54, borderRadius: R.inner, backgroundColor: C.card2, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
      <Text style={{ fontSize: 20, color: C.text, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 54, backgroundColor: C.card2, borderRadius: R.inner, paddingHorizontal: 16 }}>
      <Text style={[T.body, { flex: 1 }]}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.good, false: C.line }} />
    </View>
  );
}
