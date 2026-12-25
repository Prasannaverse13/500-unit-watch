import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";

import { t } from "@/lib/i18n";
import { useHome } from "@/lib/store";
import { monthlyCost } from "@/lib/traps";
import type { Bill, Category } from "@/lib/types";
import { Button, Eyebrow, L, Segmented, inputStyle, rupees, useTopPad, StatusFade, TAB_BAR_SPACE } from "@/ui/kit";
import { BillRow, catLabel } from "@/ui/parts";
import { C, S, T } from "@/ui/theme";

export default function BillsScreen() {
  const { bills, lang } = useHome();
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
                {rupees(list.reduce((s, b) => s + monthlyCost(b), 0))} / {lang === "ta" ? "மாதம்" : "mo"}
              </Eyebrow>
            </View>
            <View style={{ gap: 10 }}>
              {list.map((b) => (
                <BillRow key={b.id} bill={b} lang={lang} />
              ))}
            </View>
          </View>
        ))}

        {bills.length === 0 ? <Text style={[T.body, { color: C.muted, marginTop: 24 }]}>{t(lang, "emptyBody")}</Text> : null}
      </ScrollView>
      <StatusFade />
    </View>
  );
}
