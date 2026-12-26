import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { t } from "@/lib/i18n";
import { shortDate, today } from "@/lib/dates";
import { setHome, useHome } from "@/lib/store";
import { monthlyCost } from "@/lib/traps";
import type { Bill, Category, Spend } from "@/lib/types";
import { Button, Card, Divider, Eyebrow, L, Segmented, inputStyle, rupees, useTopPad, StatusFade, TAB_BAR_SPACE } from "@/ui/kit";
import { BillRow, catLabel } from "@/ui/parts";
import { C, S, T } from "@/ui/theme";

export default function BillsScreen() {
  const { bills, spends, lang } = useHome();
  const month = today().slice(0, 7);
  const recent = [...spends].sort((a, z) => z.date.localeCompare(a.date)).slice(0, 8);
  const monthTotal = spends.filter((s) => s.date.startsWith(month)).reduce((t, s) => t + s.amount, 0);
  const removeSpend = (s: Spend) =>
    Alert.alert(s.name, L(lang, "இந்தச் செலவை நீக்கவா?", "Remove this spend?"), [
      { text: L(lang, "வேண்டாம்", "Cancel"), style: "cancel" },
      { text: L(lang, "நீக்கு", "Remove"), style: "destructive", onPress: () => setHome((h) => ({ ...h, spends: h.spends.filter((x) => x.id !== s.id) })) },
    ]);
  const top = useTopPad();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"all" | "bills" | "subs">("all");
  const shown = bills.filter(
    (b) => (kind === "all" || (kind === "subs" ? b.subscription : !b.subscription)) && (!q.trim() || b.name.toLowerCase().includes(q.trim().toLowerCase())),
  );

  const groups = new Map<Category, Bill[]>();
  for (const b of [...shown].sort((a, z) => a.nextDue.localeCompare(z.nextDue))) {
    groups.set(b.category, [...(groups.get(b.category) ?? []), b]);
  }
  const ordered = [...groups.entries()].sort((a, z) => z[1].reduce((s, b) => s + monthlyCost(b), 0) - a[1].reduce((s, b) => s + monthlyCost(b), 0));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: top, paddingHorizontal: S.page, paddingBottom: TAB_BAR_SPACE }}>
        <Text style={T.largeTitle}>{t(lang, "bills")}</Text>
        <Button kind="primary" icon="plus" label={t(lang, "addBill")} onPress={() => router.push("/add")} style={{ marginTop: 18 }} />
        {bills.length > 3 ? (
          <View style={{ gap: 10, marginTop: 14 }}>
            <TextInput value={q} onChangeText={setQ} placeholder={L(lang, "தேடுங்கள்", "Search")} placeholderTextColor={C.faint} style={inputStyle} clearButtonMode="while-editing" />
            <Segmented
              value={kind}
              onChange={setKind}
              options={[
                { value: "all", label: L(lang, "எல்லாம்", "All") },
                { value: "bills", label: L(lang, "பில்கள்", "Bills") },
                { value: "subs", label: L(lang, "சந்தாக்கள்", "Subscriptions") },
              ]}
            />
          </View>
        ) : null}

        {ordered.map(([cat, list]) => (
          <View key={cat} style={{ marginTop: 24 }}>
            {/* Subo pattern: group label left, group monthly total right */}
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}>
              <Eyebrow>{catLabel(cat, lang)}</Eyebrow>
              <Eyebrow>
                {rupees(list.reduce((s, b) => s + monthlyCost(b), 0))} / {L(lang, "மாதம்", "mo")}
              </Eyebrow>
            </View>
            <View style={{ gap: 10 }}>
              {list.map((b) => (
                <BillRow key={b.id} bill={b} lang={lang} />
              ))}
            </View>
          </View>
        ))}

        {recent.length && kind === "all" && !q.trim() ? (
          <View style={{ marginTop: 24 }}>
            {/* Receipts from WhatsApp: paid once, so they never count as monthly bills or alerts. */}
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}>
              <Eyebrow>{L(lang, "ஒரு முறை செலவுகள்", "One-time spends")}</Eyebrow>
              <Eyebrow>
                {rupees(monthTotal)} {L(lang, "இந்த மாதம்", "this month")}
              </Eyebrow>
            </View>
            <Card style={{ paddingVertical: 4 }}>
              {recent.map((s, i) => (
                <View key={s.id}>
                  {i ? <Divider /> : null}
                  <Pressable onLongPress={() => removeSpend(s)} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12, gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={T.label} numberOfLines={1}>
                        {s.name}
                      </Text>
                      <Text style={T.small}>
                        {shortDate(s.date, lang)}
                        {s.source === "whatsapp" ? ` · ${L(lang, "வாட்ஸ்அப்", "WhatsApp")}` : ""}
                      </Text>
                    </View>
                    <Text style={[T.label, { fontVariant: ["tabular-nums"] }]}>{rupees(s.amount)}</Text>
                  </Pressable>
                </View>
              ))}
            </Card>
            <Text style={[T.small, { color: C.faint, marginTop: 8 }]}>{L(lang, "நீக்க, நீண்ட நேரம் அழுத்தவும்.", "Long-press to remove.")}</Text>
          </View>
        ) : null}

        {bills.length === 0 && spends.length === 0 ? <Text style={[T.body, { color: C.muted, marginTop: 24 }]}>{t(lang, "emptyBody")}</Text> : null}
      </ScrollView>
      <StatusFade />
    </View>
  );
}
