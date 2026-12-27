import { fromBcp } from "@/lib/langs";
import { L } from "@/lib/tr";
import type { Lang } from "@/lib/types";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useMemo, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, say } from "@/lib/api";
import { addDays, shortDate, today } from "@/lib/dates";
import { forecast, type Reading } from "@/lib/forecast";
import { t } from "@/lib/i18n";
import { setHome, useHome } from "@/lib/store";
import { TN_DOMESTIC, cliffPenalty } from "@/lib/tariff";
import { useVoice } from "@/lib/useVoice";
import { Button, Card, Eyebrow, inputStyle, rupees } from "@/ui/kit";
import { CliffBar, Grid500 } from "@/ui/parts";
import { C, R, S, T } from "@/ui/theme";

type Plan = Awaited<ReturnType<typeof api.plan>>["plan"];

export default function MeterScreen() {
  const home = useHome();
  const { lang, meter } = home;
  const insets = useSafeAreaInsets();
  const voice = useVoice();
  const f = useMemo(() => (meter ? forecast(meter) : null), [meter]);
  const key = JSON.stringify(meter);

  // Prism's probability and the 105B plan are tied to the exact readings they saw.
  const [prism, setPrism] = useState<{ key: string; p: number } | null>(null);
  const [plan, setPlan] = useState<{ key: string; plan: Plan } | null>(null);
  const [busy, setBusy] = useState<null | "photo" | "voice" | "plan" | "ask" | "speak">(null);
  const [typed, setTyped] = useState("");
  const [recFor, setRecFor] = useState<null | "reading" | "ask">(null);

  useEffect(() => {
    if (!meter || !meter.readings.length) return;
    let live = true;
    api
      .decide(meter, home.appliances.join(", "))
      .then((r) => live && setPrism({ key, p: r.probability }))
      .catch(() => {});
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const fail = (e: unknown) => Alert.alert("", (e as Error).message);

  if (!meter || !f) return <Setup lang={lang} topInset={insets.top} />;

  const p = prism?.key === key ? prism.p : f.statProbability;
  const last = meter.readings.at(-1)?.value ?? meter.startReading;

  const add = (value: number, source: Reading["source"]) => {
    if (value < last) return Alert.alert("", L(lang, `இது கடைசி அளவை (${last}) விடக் குறைவு.`, `That is lower than the last reading (${last}).`));
    if (value - last > 2000) return Alert.alert("", L(lang, "இது மிக அதிகம். எண்ணைச் சரிபாருங்கள்.", "That is a very big jump. Check the number."));
    setHome((h) => (h.meter ? { ...h, meter: { ...h.meter, readings: [...h.meter.readings, { date: today(), value, source }] } } : h));
    setTyped("");
  };

  const photo = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.7 });
      if (res.canceled) return;
      setBusy("photo");
      const r = await api.readMeter(res.assets[0].uri);
      Alert.alert(L(lang, "மீட்டர் அளவு", "Meter reading"), `${r.reading} kWh`, [
        { text: t(lang, "cancel"), style: "cancel" },
        { text: t(lang, "save"), onPress: () => add(r.reading, "photo") },
      ]);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const sayReading = async () => {
    try {
      if (voice.phaseNow() === "starting") return;
      if (voice.phaseNow() === "idle") {
        await voice.start();
        return setRecFor("reading");
      }
      if (recFor !== "reading") return;
      setRecFor(null);
      const uri = await voice.stop();
      if (!uri) return;
      setBusy("voice");
      const r = await api.listen(uri, "reading");
      if (r.reading) setTyped(String(r.reading));
      else Alert.alert("", r.transcript || "—");
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const ask = async () => {
    try {
      if (voice.phaseNow() === "starting") return;
      if (voice.phaseNow() === "idle") {
        await voice.start();
        return setRecFor("ask");
      }
      if (recFor !== "ask") return;
      setRecFor(null);
      const uri = await voice.stop();
      if (!uri) return;
      setBusy("ask");
      const r = await api.listen(uri, "question", { cycle: meter, bills: home.bills, lang });
      if (r.answer) {
        Alert.alert(r.transcript, r.answer);
        await say(r.answer, fromBcp(r.lang, lang));
      }
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const makePlan = async () => {
    setBusy("plan");
    try {
      const r = await api.plan(meter, home.appliances, p, lang);
      setPlan({ key: key + lang, plan: r.plan });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const currentPlan = plan?.key === key + lang ? plan.plan : null;
  const planText = (ta: string, en: string, local?: string) => (lang === "ta" ? ta : lang === "en" ? en : (local ?? en));
  const high = f.alreadyCrossed || p >= 0.6;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 56, paddingHorizontal: S.page, paddingBottom: 48, gap: S.gap }} keyboardShouldPersistTaps="handled">
        <Eyebrow>
          {t(lang, "electricity")} · TNEB · {shortDate(meter.startDate, lang)} → {shortDate(addDays(meter.startDate, TN_DOMESTIC.cycleDays), lang)}
        </Eyebrow>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
          <Text style={[T.numeral, { fontSize: 72 }]}>{Math.round(f.used)}</Text>
          <Text style={[T.body, { color: C.muted }]}>{t(lang, "of500")}</Text>
        </View>

        <Card>
          <Grid500 used={f.used} projected={f.projected} />
          <CliffBar f={f} lang={lang} />
        </Card>

        {/* The verdict. Yellow only when money is really at risk. */}
        <Card alert={high} style={!high && p >= 0.3 ? { borderWidth: 1.5, borderColor: C.yellow } : undefined}>
          <Eyebrow style={{ color: high ? C.onYellow : C.muted }}>
            {t(lang, "chance")} · {prism?.key === key ? "Sarvam Prism" : L(lang, "கணக்கு", "estimate")}
          </Eyebrow>
          <Text style={[T.numeral, { color: high ? C.onYellow : C.text, marginTop: 6 }]}>{Math.round(p * 100)}%</Text>
          <Text style={[T.body, { color: high ? C.onYellow : C.text }]}>
            {f.alreadyCrossed
              ? L(lang, "500 யூனிட்டைத் தாண்டிவிட்டீர்கள்.", "You have crossed 500 units.")
              : p >= 0.3
                ? L(lang, `இந்த வேகத்தில் 500-ஐத் தாண்டுவீர்கள். இந்த பில்லில் ${rupees(cliffPenalty())} கூடுதல்.`, `At this pace you will cross 500. That is ${rupees(cliffPenalty())} more on this bill.`)
                : L(lang, "நீங்கள் 500-க்குள் இருப்பீர்கள்.", "You will stay under 500.")}
          </Text>
        </Card>

        <View style={{ flexDirection: "row", gap: S.gap }}>
          <Metric label={t(lang, "safePerDay")} value={`${f.safeDailyBudget.toFixed(1)}`} warn={f.pace > f.safeDailyBudget} />
          <Metric label={t(lang, "daysLeft")} value={`${Math.round(f.daysLeft)}`} />
        </View>
        <View style={{ flexDirection: "row", gap: S.gap }}>
          <Metric label={t(lang, "projected")} value={`${Math.round(f.projected)}`} />
          <Metric label={t(lang, "bill")} value={rupees(f.projectedBill.total)} />
        </View>

        <Card style={{ gap: 10 }}>
          <Eyebrow>{t(lang, "addReading")}</Eyebrow>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TextInput
              value={typed}
              onChangeText={(v) => setTyped(v.replace(/[^\d]/g, ""))}
              keyboardType="number-pad"
              placeholder={String(last)}
              placeholderTextColor={C.faint}
              style={[inputStyle, { flex: 1, fontSize: 24, fontWeight: "300" }]}
            />
            <Button kind="primary" label={t(lang, "save")} disabled={!typed} onPress={() => add(Number(typed), "typed")} />
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Button icon="camera.fill" label={t(lang, "photo")} busy={busy === "photo"} onPress={photo} style={{ flex: 1 }} />
            <Button icon={recFor === "reading" ? "stop.fill" : "mic.fill"} label={recFor === "reading" ? `${voice.seconds}s` : t(lang, "speak")} busy={busy === "voice"} onPress={sayReading} style={{ flex: 1 }} />
          </View>
        </Card>

        <Card style={{ gap: 12 }}>
          <Eyebrow>{t(lang, "plan")} · Sarvam 105B</Eyebrow>
          {currentPlan ? (
            <>
              <Text style={T.body}>{planText(currentPlan.alert_ta, currentPlan.alert_en, currentPlan.alert_local)}</Text>
              {currentPlan.steps.map((s, i) => (
                <View key={i} style={{ flexDirection: "row", gap: 12, backgroundColor: C.card2, borderRadius: R.inner, padding: 14 }}>
                  <Text style={[T.title, { color: C.muted, width: 22 }]}>{i + 1}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={T.body}>{planText(s.action_ta, s.action_en, s.action_local)}</Text>
                    <Text style={[T.small, { marginTop: 4 }]}>−{s.units_saved} {t(lang, "units")}</Text>
                  </View>
                </View>
              ))}
              <Button
                icon="speaker.wave.2.fill"
                label={t(lang, "listen")}
                busy={busy === "speak"}
                onPress={async () => {
                  setBusy("speak");
                  await say(planText(currentPlan.alert_ta, currentPlan.alert_en, currentPlan.alert_local), lang).catch(fail);
                  setBusy(null);
                }}
              />
            </>
          ) : (
            <Button label={t(lang, "makePlan")} busy={busy === "plan"} onPress={makePlan} />
          )}
        </Card>

        <Card style={{ gap: 10 }}>
          <Eyebrow>{t(lang, "ask")}</Eyebrow>
          <Text style={T.small}>{t(lang, "askHint")}</Text>
          <Button icon={recFor === "ask" ? "stop.fill" : "mic.fill"} label={recFor === "ask" ? `${t(lang, "stop")} · ${voice.seconds}s` : t(lang, "ask")} busy={busy === "ask"} onPress={ask} />
        </Card>

        <Card style={{ gap: 8 }}>
          {[{ date: meter.startDate, value: meter.startReading, source: "typed" as const }, ...meter.readings].map((r, i) => (
            <View key={i} style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={T.small}>{shortDate(r.date, lang)}</Text>
              <Text style={[T.body, { fontVariant: ["tabular-nums"] }]}>{r.value}</Text>
            </View>
          ))}
          <Button
            kind="ghost"
            label={L(lang, "புதிய சுழற்சி", "New cycle")}
            onPress={() => setHome((h) => ({ ...h, meter: h.meter ? { startDate: today(), startReading: last, readings: [] } : null }))}
            style={{ marginTop: 6 }}
          />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Metric({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <Card style={[{ flex: 1 }, warn ? { borderWidth: 1.5, borderColor: C.yellow } : null]}>
      <Eyebrow>{label}</Eyebrow>
      <Text style={[T.title, { fontSize: 26, fontWeight: "400", marginTop: 6, fontVariant: ["tabular-nums"] }]}>{value}</Text>
    </Card>
  );
}

function Setup({ lang, topInset }: { lang: Lang; topInset: number }) {
  const [daysAgo, setDaysAgo] = useState(20);
  const [start, setStart] = useState("");
  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: topInset + 56, paddingHorizontal: S.page, gap: 16 }} keyboardShouldPersistTaps="handled">
      <Text style={T.largeTitle}>{t(lang, "setupMeter")}</Text>
      <Text style={[T.body, { color: C.muted }]}>{t(lang, "setupMeterBody")}</Text>
      <Eyebrow>{L(lang, "கடைசி பில்லின் மீட்டர் அளவு", "Meter reading on your last bill")}</Eyebrow>
      <TextInput value={start} onChangeText={(v) => setStart(v.replace(/[^\d]/g, ""))} keyboardType="number-pad" placeholder="18240" placeholderTextColor={C.faint} style={[inputStyle, { fontSize: 28, fontWeight: "300" }]} />
      <Eyebrow>{L(lang, "அது எத்தனை நாள் முன்பு?", "How many days ago was that?")}</Eyebrow>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Button label="−" onPress={() => setDaysAgo((d) => Math.max(0, d - 1))} style={{ width: 64 }} />
        <Text style={[T.numeral, { flex: 1, textAlign: "center", fontSize: 40 }]}>{daysAgo}</Text>
        <Button label="+" onPress={() => setDaysAgo((d) => Math.min(60, d + 1))} style={{ width: 64 }} />
      </View>
      <Button
        kind="primary"
        label={t(lang, "save")}
        disabled={!start}
        onPress={() => setHome((h) => ({ ...h, meter: { startDate: addDays(today(), -daysAgo), startReading: Number(start), readings: [] } }))}
      />
    </ScrollView>
  );
}
