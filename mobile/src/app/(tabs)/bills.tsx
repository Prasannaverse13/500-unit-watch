import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";

import { t } from "@/lib/i18n";
import { useHome } from "@/lib/store";
import { monthlyCost } from "@/lib/traps";
import type { Bill, Category } from "@/lib/types";
import { Button, Eyebrow, rupees, useTopPad } from "@/ui/kit";
import { BillRow, catLabel } from "@/ui/parts";
import { C, S, T } from "@/ui/theme";

export default function BillsScreen() {
  const { bills, lang } = useHome();
  const top = useTopPad();

  const groups = new Map<Category, Bill[]>();
  for (const b of [...bills].sort((a, z) => a.nextDue.localeCompare(z.nextDue))) {
    groups.set(b.category, [...(groups.get(b.category) ?? []), b]);
  }
  const ordered = [...groups.entries()].sort((a, z) => z[1].reduce((s, b) => s + monthlyCost(b), 0) - a[1].reduce((s, b) => s + monthlyCost(b), 0));

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: top, paddingHorizontal: S.page, paddingBottom: 40 }}>
      <Text style={T.largeTitle}>{t(lang, "bills")}</Text>
      <Button kind="primary" icon="plus" label={t(lang, "addBill")} onPress={() => router.push("/add")} style={{ marginTop: 18 }} />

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
  );
}
