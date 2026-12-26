import { useMemo, useState } from "react";
import { ScrollView, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { scheduleReminders } from "@/lib/reminders";
import { setHome, useHome } from "@/lib/store";
import { activeTraps } from "@/lib/traps";
import { Button, Card, Chip, Eyebrow, L } from "@/ui/kit";
import { C, R, S, T } from "@/ui/theme";
import { pick } from "@/lib/tr";

/** Reminder settings, after Clearful's notification settings (Refero): time, days, and per-type switches in cards. */
const KINDS: [string, { ta: string; en: string }][] = [
  ["cliff", { ta: "மின்சாரம் 500 யூனிட்", en: "Electricity 500-unit line" }],
  ["late_fee", { ta: "கட்ட வேண்டிய நாள், தாமதக் கட்டணம்", en: "Due dates and late fees" }],
  ["trial", { ta: "இலவச சோதனை முடிவு", en: "Free trials ending" }],
  ["unused", { ta: "பயன்படுத்தாத சந்தாக்கள்", en: "Unused subscriptions" }],
  ["renewal", { ta: "தானியங்கி புதுப்பித்தல்", en: "Auto-renewals" }],
  ["price_hike", { ta: "விலை உயர்வு", en: "Price rises" }],
  ["duplicate", { ta: "ஒரே வேலைக்கு இரண்டு ஆப்", en: "Two apps for one job" }],
];
const fmtHour = (h: number) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? "AM" : "PM"}`;

export default function RemindersScreen() {
  const home = useHome();
  const { lang, prefs } = home;
  const insets = useSafeAreaInsets();
  const traps = useMemo(() => activeTraps(home), [home]);
  const [result, setResult] = useState<string | null>(null);
  const set = (p: Partial<typeof prefs>) => setHome((h) => ({ ...h, prefs: { ...h.prefs, ...p } }));

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 56, paddingHorizontal: S.page, paddingBottom: 40, gap: S.gap }}>
      <Text style={T.largeTitle}>{L(lang, "நினைவூட்டல்கள்", "Reminders")}</Text>

      <Card style={{ gap: 12 }}>
        <Eyebrow>{L(lang, "நேரம்", "Time")}</Eyebrow>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {[7, 8, 9, 12, 18, 20].map((h) => (
            <Chip key={h} label={fmtHour(h)} on={prefs.reminderHour === h} onPress={() => set({ reminderHour: h })} />
          ))}
        </View>
        <Eyebrow style={{ marginTop: 6 }}>{L(lang, "எத்தனை நாள் முன்பு", "How many days before")}</Eyebrow>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {[1, 2, 3].map((d) => (
            <Chip key={d} label={L(lang, `${d} நாள்`, `${d} day${d > 1 ? "s" : ""}`)} on={prefs.daysBefore === d} onPress={() => set({ daysBefore: d })} />
          ))}
        </View>
      </Card>

      <Card style={{ gap: 4 }}>
        <Eyebrow style={{ marginBottom: 6 }}>{L(lang, "எதைப் பற்றி", "Remind me about")}</Eyebrow>
        {KINDS.map(([k, label]) => (
          <View key={k} style={{ flexDirection: "row", alignItems: "center", minHeight: 54, borderTopWidth: k === "cliff" ? 0 : 1, borderColor: C.line }}>
            <Text style={[T.body, { flex: 1 }]}>{pick(label, lang)}</Text>
            <Switch value={prefs.kinds[k] !== false} onValueChange={(v) => set({ kinds: { ...prefs.kinds, [k]: v } })} trackColor={{ true: C.good, false: C.line }} />
          </View>
        ))}
      </Card>

      <Card style={{ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: R.card }}>
        <View style={{ flex: 1 }}>
          <Text style={T.label}>{L(lang, "வாட்ஸ்அப்பிலும் அனுப்பு", "Also send on WhatsApp")}</Text>
          <Text style={T.small}>{L(lang, "முக்கிய எச்சரிக்கை வரும்போது குடும்பத்துக்கு", "To family when an urgent alert appears")}</Text>
        </View>
        <Switch value={prefs.autoWhatsapp} onValueChange={(v) => set({ autoWhatsapp: v })} trackColor={{ true: C.good, false: C.line }} />
      </Card>

      <Button
        kind="primary"
        icon="bell.fill"
        label={L(lang, "நினைவூட்டல்களைப் புதுப்பி", "Update reminders")}
        onPress={async () => {
          const n = await scheduleReminders(traps, lang, home.prefs).catch(() => 0);
          setResult(n ? L(lang, `${n} நினைவூட்டல்கள் அமைக்கப்பட்டன.`, `${n} reminders scheduled.`) : L(lang, "அனுமதி இல்லை அல்லது நினைவூட்ட எதுவும் இல்லை.", "No permission, or nothing to remind about."));
        }}
      />
      {result ? <Text style={[T.small, { textAlign: "center" }]}>{result}</Text> : null}
    </ScrollView>
  );
}
