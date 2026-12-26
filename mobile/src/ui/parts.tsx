import { L , pick } from "@/lib/tr";
import { router } from "expo-router";
import { Text, View } from "react-native";

import { relDays, shortDate, daysUntil } from "@/lib/dates";
import type { Forecast } from "@/lib/forecast";
import { CATEGORY, CYCLE, t } from "@/lib/i18n";
import { TN_DOMESTIC, cliffPenalty } from "@/lib/tariff";
import type { Trap } from "@/lib/traps";
import type { Bill, Lang } from "@/lib/types";

import { Avatar, Card, Dot, dayColor, rupees } from "./kit";
import { C, R, T } from "./theme";


/** Horizontal "Up next"-style card (Subo pattern): status dot + time, title, the money. */
export function TrapCard({ trap, lang, width }: { trap: Trap; lang: Lang; width?: number }) {
  const open = () => (trap.kind === "cliff" ? router.push("/meter") : trap.billId ? router.push(`/bill/${trap.billId}`) : undefined);
  return (
    <Card onPress={open} style={[{ minHeight: 190, justifyContent: "space-between" }, width ? { width } : null]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Dot color={trap.severity === "high" ? C.yellow : dayColor(trap.days)} />
        <Text style={[T.small, { color: C.text }]}>{relDays(trap.days, lang)}</Text>
      </View>
      <Text style={[T.label, { marginTop: 12 }]} numberOfLines={3}>
        {pick(trap.title, lang)}
      </Text>
      <Text style={[T.small, { marginTop: 6 }]} numberOfLines={3}>
        {pick(trap.action, lang)}
      </Text>
      {trap.saving > 0 ? (
        <Text style={{ marginTop: 12, fontSize: 24, fontWeight: "500", color: C.yellow, fontVariant: ["tabular-nums"] }}>
          {t(lang, "saveUpTo", { v: rupees(trap.saving) })}
        </Text>
      ) : null}
    </Card>
  );
}

/** Subo-style row: avatar | name + date | price + cycle. The right column never shrinks, so nothing overlaps. */
export function BillRow({ bill, lang }: { bill: Bill; lang: Lang }) {
  const days = daysUntil(bill.nextDue);
  return (
    <Card onPress={() => router.push(`/bill/${bill.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14 }}>
      <Avatar name={bill.name} category={bill.category} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={[T.label, { flexShrink: 1 }]} numberOfLines={1}>
            {bill.name}
          </Text>
          {bill.needsReview ? (
            <View style={{ backgroundColor: "#3A2A10", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
              <Text style={{ fontSize: 11, fontWeight: "700", color: C.soon }}>{L(lang, "சரிபார்", "CHECK")}</Text>
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 }}>
          <Dot color={dayColor(days)} size={7} />
          <Text style={[T.small, { flexShrink: 1 }]} numberOfLines={1}>
            {shortDate(bill.nextDue, lang)} · {relDays(days, lang)}
          </Text>
        </View>
      </View>
      <View style={{ alignItems: "flex-end", flexShrink: 0 }}>
        <Text style={[T.label, { fontVariant: ["tabular-nums"] }]}>{rupees(bill.amount)}</Text>
        <Text style={T.small} numberOfLines={1}>
          {pick(CYCLE[bill.cycle], lang)}
          {bill.subscription && bill.autoRenew ? " ↻" : ""}
        </Text>
      </View>
    </Card>
  );
}

/** The 500 grid: 50 dots of 10 units. Filled = used, outlined = projected, yellow = over the line. */
export function Grid500({ used, projected, dot = 13 }: { used: number; projected: number; dot?: number }) {
  const cells = Array.from({ length: 50 }, (_, i) => {
    const lo = i * 10;
    if (used > lo) return "used";
    if (projected > lo) return "proj";
    return "empty";
  });
  const over = Math.min(20, Math.max(0, Math.ceil((projected - TN_DOMESTIC.cliff) / 10)));
  return (
    <View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {cells.map((c, i) => (
          <View
            key={i}
            style={{
              width: dot,
              height: dot,
              borderRadius: dot,
              backgroundColor: c === "used" ? C.text : "transparent",
              borderWidth: c === "used" ? 0 : 1.5,
              borderColor: c === "proj" ? C.text : C.line,
            }}
          />
        ))}
      </View>
      {over > 0 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderStyle: "dashed", borderColor: C.yellow }}>
          {Array.from({ length: over }, (_, i) => (
            <View key={i} style={{ width: dot, height: dot, borderRadius: dot, backgroundColor: C.yellow }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Copilot-style threshold tag on a single projection track. */
export function CliffBar({ f, lang }: { f: Forecast; lang: Lang }) {
  const max = Math.max(600, f.projected * 1.08);
  const pct = (v: number) => `${Math.min(100, (v / max) * 100)}%` as const;
  const over = f.projected > TN_DOMESTIC.cliff;
  return (
    <View style={{ marginTop: 34 }}>
      <View style={{ position: "absolute", left: pct(TN_DOMESTIC.cliff), top: -30, width: 120, marginLeft: -60, alignItems: "center" }}>
        <View style={{ backgroundColor: C.yellow, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
          <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: "700", color: C.onYellow }}>500 · +{rupees(cliffPenalty())}</Text>
        </View>
      </View>
      <View style={{ height: 14, borderRadius: R.chip, backgroundColor: C.card2, overflow: "hidden" }}>
        <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: pct(f.projected), backgroundColor: over ? C.yellow : C.faint, opacity: 0.55 }} />
        <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: pct(f.used), backgroundColor: C.text }} />
      </View>
      <View style={{ position: "absolute", left: pct(TN_DOMESTIC.cliff), top: -6, width: 2, height: 26, backgroundColor: C.yellow }} />
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8 }}>
        <Text style={T.small}>
          {Math.round(f.used)} {t(lang, "units")}
        </Text>
        <Text style={[T.small, over && { color: C.yellow }]}>
          → {Math.round(f.projected)} {t(lang, "units")}
        </Text>
      </View>
    </View>
  );
}

/** Category label helper for grouped lists. */
export const catLabel = (c: Bill["category"], lang: Lang) => pick(CATEGORY[c], lang);
