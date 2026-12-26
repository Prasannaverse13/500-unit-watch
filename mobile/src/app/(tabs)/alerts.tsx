import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";

import { say } from "@/lib/api";
import { trapText } from "@/lib/digest";
import { openWhatsApp } from "@/lib/share";
import { relDays, shortDate } from "@/lib/dates";
import { resolveTrap, snoozeTrap, useHome } from "@/lib/store";
import { activeTraps, savedTotal, totalAtRisk, type Trap, type TrapKind } from "@/lib/traps";
import type { Lang, Member } from "@/lib/types";
import { Button, Card, Chip, Dot, Eyebrow, L, Segmented, dayColor, rupees, useTopPad, StatusFade, TAB_BAR_SPACE } from "@/ui/kit";
import { C, S, T } from "@/ui/theme";
import { pick } from "@/lib/tr";

/**
 * Alerts, after Coinbase's dark notification list (Refero): filter pills on
 * top, full-width cards, and a clear way to deal with each one. Here "deal
 * with" means: done (counts as money kept), later (snooze 3 days), listen,
 * or the cancel guide for subscriptions.
 */
type Filter = "all" | "power" | "due" | "subs" | "price";
const FILTER_KINDS: Record<Filter, TrapKind[] | null> = {
  all: null,
  power: ["cliff"],
  due: ["late_fee"],
  subs: ["unused", "trial", "renewal", "duplicate"],
  price: ["price_hike"],
};

export default function AlertsScreen() {
  const home = useHome();
  const { lang } = home;
  const top = useTopPad();
  const [tab, setTab] = useState<"open" | "done">("open");
  const [filter, setFilter] = useState<Filter>("all");
  const traps = useMemo(() => activeTraps(home), [home]);
  const shown = traps.filter((x) => !FILTER_KINDS[filter] || FILTER_KINDS[filter]!.includes(x.kind));
  const wins = [...home.wins].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: top, paddingHorizontal: S.page, paddingBottom: TAB_BAR_SPACE, gap: S.gap }}>
        <Text style={T.largeTitle}>{L(lang, "எச்சரிக்கைகள்", "Alerts")}</Text>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "open", label: L(lang, `கவனிக்க (${traps.length})`, `To do (${traps.length})`) },
            { value: "done", label: L(lang, "மிச்சம்", "Kept") },
          ]}
        />

        {tab === "open" ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -S.page }} contentContainerStyle={{ paddingHorizontal: S.page, gap: 8 }}>
              {(
                [
                  ["all", L(lang, "எல்லாம்", "All")],
                  ["power", L(lang, "மின்சாரம்", "Electricity")],
                  ["due", L(lang, "கட்ட வேண்டியவை", "Due soon")],
                  ["subs", L(lang, "சந்தாக்கள்", "Subscriptions")],
                  ["price", L(lang, "விலை உயர்வு", "Price rises")],
                ] as [Filter, string][]
              ).map(([k, label]) => (
                <Chip key={k} label={label} on={filter === k} onPress={() => setFilter(k)} />
              ))}
            </ScrollView>

            {shown.length ? (
              <Text style={T.small}>
                {L(lang, "இவற்றைக் கவனித்தால் மிச்சம்:", "Deal with these to keep:")} <Text style={{ color: C.yellow, fontWeight: "600" }}>{rupees(totalAtRisk(shown))}</Text>
              </Text>
            ) : (
              <Card style={{ alignItems: "center", gap: 8, paddingVertical: 34 }}>
                <Text style={{ fontSize: 40 }}>🛡️</Text>
                <Text style={T.label}>{L(lang, "இப்போது எதுவும் இல்லை", "Nothing to do right now")}</Text>
                <Text style={[T.small, { textAlign: "center" }]}>{L(lang, "புதிய பொறி வந்தால் சொல்கிறோம்.", "We'll tell you when a new trap appears.")}</Text>
              </Card>
            )}

            {shown.map((tr) => (
              <AlertCard key={tr.id} trap={tr} lang={lang} to={home.members[0]} />
            ))}
          </>
        ) : (
          <>
            <Card>
              <Eyebrow>{L(lang, "காவல் மூலம் மிச்சப்படுத்தியது", "Kept with Kaval")}</Eyebrow>
              <Text style={[T.numeral, { marginTop: 6 }]}>{rupees(savedTotal(home))}</Text>
              <Text style={T.small}>{L(lang, `${wins.length} முறை`, `${wins.length} times`)}</Text>
            </Card>
            {wins.map((w) => (
              <View key={w.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}>
                <Dot color={C.good} />
                <View style={{ flex: 1 }}>
                  <Text style={T.label}>{pick(w.title, lang)}</Text>
                  <Text style={T.small}>{shortDate(w.date, lang)}</Text>
                </View>
                <Text style={[T.label, { color: C.good }]}>+{rupees(w.amount)}</Text>
              </View>
            ))}
          </>
        )}
      </ScrollView>
      <StatusFade />
    </View>
  );
}

function AlertCard({ trap, lang, to }: { trap: Trap; lang: Lang; to?: Member }) {
  const [busy, setBusy] = useState(false);
  const cancellable = (trap.kind === "unused" || trap.kind === "trial" || trap.kind === "renewal") && trap.billId;
  const open = () => (trap.kind === "cliff" ? router.push("/meter") : trap.billId ? router.push(`/bill/${trap.billId}`) : undefined);

  return (
    <Card onPress={open} style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Dot color={trap.severity === "high" ? C.yellow : dayColor(trap.days)} />
          <Eyebrow>{relDays(trap.days, lang)}</Eyebrow>
        </View>
        {trap.saving > 0 ? <Text style={{ fontSize: 20, fontWeight: "600", color: C.yellow }}>{rupees(trap.saving)}</Text> : null}
      </View>
      <Text style={T.label}>{pick(trap.title, lang)}</Text>
      <Text style={T.small}>{pick(trap.action, lang)}</Text>
      {trap.yearly ? <Text style={[T.small, { color: C.text }]}>{L(lang, `வருடத்துக்கு ${rupees(trap.yearly)}`, `${rupees(trap.yearly)} a year`)}</Text> : null}
      <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
        <Button
          icon="checkmark"
          label={L(lang, "முடிந்தது", "Done")}
          onPress={() => resolveTrap(trap.id, trap.saving, trap.title)}
          style={{ flex: 1, minHeight: 46 }}
        />
        <Button icon="clock" label={L(lang, "பிறகு", "Later")} onPress={() => snoozeTrap(trap.id)} style={{ flex: 1, minHeight: 46 }} />
        <Button
          icon="speaker.wave.2.fill"
          label=""
          accessibilityLabel={L(lang, "கேளுங்கள்", "Listen")}
          busy={busy}
          onPress={async () => {
            setBusy(true);
            await say(`${pick(trap.title, lang)}. ${pick(trap.action, lang)}`.replace(/₹([\d,]+)/g, L(lang, "$1 ரூபாய்", "$1 rupees")), lang).catch((e) => Alert.alert("", (e as Error).message));
            setBusy(false);
          }}
          style={{ width: 54, minHeight: 46, paddingHorizontal: 0 }}
        />
        <Button
          icon="message.fill"
          label=""
          accessibilityLabel={L(lang, "வாட்ஸ்அப்பில் அனுப்பு", "Send on WhatsApp")}
          onPress={() => openWhatsApp(trapText(trap, to?.lang ?? lang), to?.whatsapp)}
          style={{ width: 54, minHeight: 46, paddingHorizontal: 0 }}
        />
      </View>
      {cancellable ? <Button kind="ghost" icon="xmark.circle" label={L(lang, "எப்படி ரத்து செய்வது", "How to cancel")} onPress={() => router.push(`/cancel/${trap.billId}`)} style={{ minHeight: 46 }} /> : null}
    </Card>
  );
}
