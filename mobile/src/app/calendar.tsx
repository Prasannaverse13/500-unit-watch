import { tr } from "@/lib/tr";
import type { Lang , Bill } from "@/lib/types";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { today } from "@/lib/dates";
import { useHome } from "@/lib/store";
import { activeTraps } from "@/lib/traps";

import { Eyebrow, IconButton, L, rupees, tap } from "@/ui/kit";
import { BillRow } from "@/ui/parts";
import { C, S, T } from "@/ui/theme";

/**
 * Bills calendar, after Planny's month grid (Refero): round day cells, small
 * dots under days that have something due, today filled. Tap a day to list it.
 */
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_TA = ["ஜனவரி", "பிப்ரவரி", "மார்ச்", "ஏப்ரல்", "மே", "ஜூன்", "ஜூலை", "ஆகஸ்ட்", "செப்டம்பர்", "அக்டோபர்", "நவம்பர்", "டிசம்பர்"];
const DOW_EN = ["S", "M", "T", "W", "T", "F", "S"];
const DOW_TA = ["ஞா", "தி", "செ", "பு", "வி", "வெ", "ச"];
// Other languages: the first letter of the translated day name.
const DOW_FULL = [
  { ta: "ஞாயிறு", en: "Sunday" },
  { ta: "திங்கள்", en: "Monday" },
  { ta: "செவ்வாய்", en: "Tuesday" },
  { ta: "புதன்", en: "Wednesday" },
  { ta: "வியாழன்", en: "Thursday" },
  { ta: "வெள்ளி", en: "Friday" },
  { ta: "சனி", en: "Saturday" },
];
const dow = (lang: Lang) => (lang === "ta" ? DOW_TA : lang === "en" ? DOW_EN : DOW_FULL.map((d) => Array.from(tr(d.en, lang))[0] ?? ""));
const STEP: Record<Bill["cycle"], number> = { monthly: 1, bimonthly: 2, quarterly: 3, yearly: 12 };

const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export default function CalendarScreen() {
  const home = useHome();
  const { lang, bills } = home;
  const insets = useSafeAreaInsets();
  const now = new Date();
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [picked, setPicked] = useState(today());
  const risky = useMemo(() => new Set(activeTraps(home).map((x) => x.billId)), [home]);

  // Every due date of every bill that falls in the shown month.
  const byDay = useMemo(() => {
    const map = new Map<string, Bill[]>();
    for (const b of bills) {
      const d = new Date(`${b.nextDue}T00:00:00`);
      for (let n = 0; n < 24; n++) {
        if (d.getFullYear() === cursor.y && d.getMonth() === cursor.m) {
          const k = iso(d.getFullYear(), d.getMonth(), d.getDate());
          map.set(k, [...(map.get(k) ?? []), b]);
        }
        if (d.getFullYear() > cursor.y || (d.getFullYear() === cursor.y && d.getMonth() > cursor.m)) break;
        d.setMonth(d.getMonth() + STEP[b.cycle]);
      }
    }
    return map;
  }, [bills, cursor]);

  const first = new Date(cursor.y, cursor.m, 1).getDay();
  const days = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const monthTotal = [...byDay.values()].flat().reduce((s, b) => s + b.amount, 0);
  const list = byDay.get(picked) ?? [];
  const move = (n: number) => setCursor((c) => ({ y: c.m + n < 0 ? c.y - 1 : c.m + n > 11 ? c.y + 1 : c.y, m: (c.m + n + 12) % 12 }));

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 56, paddingHorizontal: S.page, paddingBottom: 40, gap: S.gap }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View>
          <Text style={T.largeTitle}>{(lang === "ta" ? MONTHS_TA : MONTHS_EN)[cursor.m]}</Text>
          <Eyebrow>
            {cursor.y} · {rupees(monthTotal)} {L(lang, "கட்ட வேண்டும்", "due")}
          </Eyebrow>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <IconButton icon="chevron.left" label="‹" onPress={() => move(-1)} />
          <IconButton icon="chevron.right" label="›" onPress={() => move(1)} />
        </View>
      </View>

      <View style={{ flexDirection: "row", marginTop: 8 }}>
        {dow(lang).map((d, i) => (
          <Text key={i} style={[T.small, { flex: 1, textAlign: "center", fontSize: 13 }]}>
            {d}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 6 }}>
        {cells.map((d, i) => {
          if (d === null) return <View key={i} style={{ width: `${100 / 7}%`, height: 58 }} />;
          const k = iso(cursor.y, cursor.m, d);
          const due = byDay.get(k) ?? [];
          const isToday = k === today();
          const isPicked = k === picked;
          return (
            <Pressable
              key={i}
              onPress={() => {
                tap();
                setPicked(k);
              }}
              style={{ width: `${100 / 7}%`, height: 58, alignItems: "center", gap: 4 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 40,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: isToday ? C.text : due.length ? C.card2 : "transparent",
                  borderWidth: isPicked && !isToday ? 1.5 : 0,
                  borderColor: C.text,
                }}>
                <Text style={{ fontSize: 17, fontWeight: due.length || isToday ? "600" : "400", color: isToday ? C.bg : due.length ? C.text : C.muted }}>{d}</Text>
              </View>
              <View style={{ flexDirection: "row", gap: 3, height: 6 }}>
                {due.slice(0, 3).map((b, j) => (
                  <View key={j} style={{ width: 6, height: 6, borderRadius: 6, backgroundColor: risky.has(b.id) ? C.yellow : C.muted }} />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>

      <Eyebrow style={{ marginTop: 10 }}>
        {picked} · {list.length ? rupees(list.reduce((s, b) => s + b.amount, 0)) : L(lang, "எதுவும் இல்லை", "nothing due")}
      </Eyebrow>
      <View style={{ gap: 10 }}>
        {list.map((b) => (
          <BillRow key={b.id} bill={b} lang={lang} />
        ))}
      </View>
    </ScrollView>
  );
}
