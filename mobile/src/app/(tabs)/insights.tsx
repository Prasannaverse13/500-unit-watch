import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";

import { daysUntil } from "@/lib/dates";
import { CATEGORY } from "@/lib/i18n";
import { useHome } from "@/lib/store";
import { PER_YEAR, activeTraps, monthlyCost, savedTotal } from "@/lib/traps";
import type { Bill, Category } from "@/lib/types";
import { Avatar, Card, Eyebrow, L, Segmented, rupees, useTopPad, StatusFade, TAB_BAR_SPACE } from "@/ui/kit";
import { C, R, S, T } from "@/ui/theme";
import { pick } from "@/lib/tr";

/**
 * Insights, after Dime's dark Insights screen (Refero): one big figure,
 * two summary cards, a bar chart with a dashed average line, then a
 * category split bar with a legend. Greys only: yellow stays reserved for
 * money at risk.
 */
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_TA = ["ஜன", "பிப்", "மார்", "ஏப்", "மே", "ஜூன்", "ஜூலை", "ஆக", "செப்", "அக்", "நவ", "டிச"];
const STEP: Record<Bill["cycle"], number> = { monthly: 1, bimonthly: 2, quarterly: 3, yearly: 12 };
const SHADES = ["#F2F2F2", "#BDBDBD", "#8C8C8C", "#616161", "#424242", "#2E2E2E"];

/** Money going out in each of the next 6 calendar months, from each bill's cycle. */
function outgoing(bills: Bill[]) {
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, k) => {
    const d = new Date(now.getFullYear(), now.getMonth() + k, 1);
    return { y: d.getFullYear(), m: d.getMonth(), total: 0 };
  });
  for (const b of bills) {
    const d = new Date(`${b.nextDue}T00:00:00`);
    for (let n = 0; n < 12; n++) {
      const hit = months.find((x) => x.y === d.getFullYear() && x.m === d.getMonth());
      if (hit) hit.total += b.amount;
      d.setMonth(d.getMonth() + STEP[b.cycle]);
    }
  }
  return months;
}

export default function InsightsScreen() {
  const home = useHome();
  const { lang, bills } = home;
  const top = useTopPad();
  const [period, setPeriod] = useState<"month" | "year">("month");
  const k = period === "month" ? 1 : 12;

  const monthly = bills.reduce((s, b) => s + monthlyCost(b), 0);
  const subs = bills.filter((b) => b.subscription);
  const subsMonthly = subs.reduce((s, b) => s + monthlyCost(b), 0);
  const kept = savedTotal(home);
  const atRisk = useMemo(() => activeTraps(home).reduce((s, x) => s + (x.yearly ?? x.saving), 0), [home]);
  const months = useMemo(() => outgoing(bills), [bills]);
  const max = Math.max(1, ...months.map((m) => m.total));
  const avg = months.reduce((s, m) => s + m.total, 0) / months.length;

  const byCat = new Map<Category, number>();
  for (const b of bills) byCat.set(b.category, (byCat.get(b.category) ?? 0) + monthlyCost(b));
  const cats = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  const top5 = cats.slice(0, 5);
  const rest = cats.slice(5).reduce((s, [, v]) => s + v, 0);
  const split = rest > 0 ? [...top5, ["other", rest] as [Category, number]] : top5;
  const biggest = [...bills].sort((a, b) => b.amount * PER_YEAR[b.cycle] - a.amount * PER_YEAR[a.cycle]).slice(0, 3);
  const unused = subs.filter((b) => b.lastUsed && daysUntil(b.lastUsed) <= -30);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: top, paddingHorizontal: S.page, paddingBottom: TAB_BAR_SPACE, gap: S.gap }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={T.largeTitle}>{L(lang, "கணக்கு", "Insights")}</Text>
          <View style={{ width: 170 }}>
            <Segmented value={period} onChange={setPeriod} options={[{ value: "month", label: L(lang, "மாதம்", "Month") }, { value: "year", label: L(lang, "வருடம்", "Year") }]} />
          </View>
        </View>

        <View style={{ marginTop: 6 }}>
          <Eyebrow>{period === "month" ? L(lang, "மாதம் சராசரி செலவு", "Bills per month") : L(lang, "வருட செலவு", "Bills per year")}</Eyebrow>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 }}>
            <Text style={T.numeral}>{rupees(monthly * k)}</Text>
            {kept > 0 ? (
              <View style={{ backgroundColor: "#0F2A17", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
                <Text style={{ color: C.good, fontWeight: "700", fontSize: 14 }}>−{rupees(kept)}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: S.gap }}>
          <Card style={{ flex: 1 }}>
            <Eyebrow>{L(lang, "சந்தாக்கள்", "Subscriptions")}</Eyebrow>
            <Text style={[T.title, { marginTop: 6 }]}>{rupees(subsMonthly * k)}</Text>
            <Text style={T.small}>{L(lang, `${subs.length} செயலில்`, `${subs.length} active`)}</Text>
          </Card>
          <Card style={{ flex: 1 }} onPress={() => router.push("/alerts")}>
            <Eyebrow>{L(lang, "வருடத்தில் மிச்சப்படுத்தலாம்", "Could keep a year")}</Eyebrow>
            <Text style={[T.title, { marginTop: 6, color: atRisk > 0 ? C.yellow : C.text }]}>{rupees(atRisk)}</Text>
            <Text style={T.small}>{L(lang, "எச்சரிக்கைகளைப் பாருங்கள்", "See alerts")}</Text>
          </Card>
        </View>

        <Card>
          <Eyebrow>{L(lang, "அடுத்த 6 மாதம் கட்ட வேண்டியது", "Due in the next 6 months")}</Eyebrow>
          <View style={{ height: 170, flexDirection: "row", alignItems: "flex-end", gap: 10, marginTop: 18 }}>
            {months.map((m, idx) => (
              <View key={idx} style={{ flex: 1, alignItems: "center", gap: 6 }}>
                <Text style={[T.small, { fontSize: 11 }]} numberOfLines={1}>
                  {m.total >= 1000 ? `${Math.round(m.total / 100) / 10}k` : Math.round(m.total)}
                </Text>
                <View style={{ width: "100%", height: 120, justifyContent: "flex-end", backgroundColor: C.card2, borderRadius: 8, overflow: "hidden" }}>
                  <View style={{ height: `${(m.total / max) * 100}%`, backgroundColor: idx === 0 ? C.text : C.faint, borderRadius: 8 }} />
                </View>
              </View>
            ))}
            {/* dashed average line, Dime-style */}
            <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: (avg / max) * 120, borderTopWidth: 1, borderStyle: "dashed", borderColor: C.muted }} />
          </View>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
            {months.map((m, idx) => (
              <Text key={idx} style={[T.small, { flex: 1, textAlign: "center", fontSize: 12, color: idx === 0 ? C.text : C.muted }]}>
                {(lang === "ta" ? MONTHS_TA : MONTHS_EN)[m.m]}
              </Text>
            ))}
          </View>
        </Card>

        {split.length ? (
          <Card style={{ gap: 14 }}>
            <Eyebrow>{L(lang, "எதில் அதிகம் போகிறது", "Where it goes")}</Eyebrow>
            <View style={{ flexDirection: "row", height: 18, borderRadius: R.chip, overflow: "hidden", gap: 2 }}>
              {split.map(([c, v], idx) => (
                <View key={c + idx} style={{ flex: v, backgroundColor: SHADES[idx] }} />
              ))}
            </View>
            <View style={{ gap: 10 }}>
              {split.map(([c, v], idx) => (
                <View key={c + idx} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: SHADES[idx] }} />
                  <Text style={[T.body, { flex: 1 }]}>{pick(CATEGORY[c], lang)}</Text>
                  <Text style={[T.small, { width: 44, textAlign: "right" }]}>{Math.round((v / monthly) * 100)}%</Text>
                  <Text style={[T.label, { width: 90, textAlign: "right", fontVariant: ["tabular-nums"] }]}>{rupees(v * k)}</Text>
                </View>
              ))}
            </View>
          </Card>
        ) : null}

        {biggest.length ? (
          <Card style={{ gap: 12 }}>
            <Eyebrow>{L(lang, "பெரிய பில்கள் (வருடத்துக்கு)", "Biggest bills (per year)")}</Eyebrow>
            {biggest.map((b) => (
              <View key={b.id} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Avatar name={b.name} category={b.category} size={38} />
                <Text style={[T.body, { flex: 1 }]} numberOfLines={1}>
                  {b.name}
                </Text>
                <Text style={[T.label, { fontVariant: ["tabular-nums"] }]}>{rupees(b.amount * PER_YEAR[b.cycle])}</Text>
              </View>
            ))}
          </Card>
        ) : null}

        {unused.length ? (
          <Card style={{ borderWidth: 1.5, borderColor: C.yellow, gap: 6 }} onPress={() => router.push("/alerts")}>
            <Eyebrow>{L(lang, "பயன்படுத்தாத சந்தாக்கள்", "Unused subscriptions")}</Eyebrow>
            <Text style={T.label}>{unused.map((b) => b.name).join(", ")}</Text>
            <Text style={T.small}>
              {L(lang, `வருடத்துக்கு ${rupees(unused.reduce((s, b) => s + b.amount * PER_YEAR[b.cycle], 0))} வீணாகிறது`, `${rupees(unused.reduce((s, b) => s + b.amount * PER_YEAR[b.cycle], 0))} a year wasted`)}
            </Text>
          </Card>
        ) : null}
      </ScrollView>
      <StatusFade />
    </View>
  );
}
