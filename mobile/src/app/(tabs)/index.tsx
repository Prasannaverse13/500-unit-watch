import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";

import { say } from "@/lib/api";
import { daysUntil } from "@/lib/dates";
import { digestSpeech } from "@/lib/digest";
import { forecast } from "@/lib/forecast";
import { t } from "@/lib/i18n";
import { sampleHome, setHome, useHome } from "@/lib/store";
import { activeTraps, monthlyCost, savedTotal, totalAtRisk } from "@/lib/traps";
import { Button, Card, Eyebrow, IconButton, L, SectionHeader, rupees, useTopPad, StatusFade, TAB_BAR_SPACE } from "@/ui/kit";
import { BillRow, CliffBar, TrapCard } from "@/ui/parts";
import { C, S, T } from "@/ui/theme";

export default function HomeScreen() {
  const home = useHome();
  const { lang } = home;
  const top = useTopPad();
  const traps = useMemo(() => activeTraps(home), [home]);
  const kept = savedTotal(home);
  const toReview = home.bills.filter((b) => b.needsReview);
  const total = totalAtRisk(traps);
  const monthly = home.bills.reduce((s, b) => s + monthlyCost(b), 0);
  const upNext = [...home.bills].sort((a, b) => a.nextDue.localeCompare(b.nextDue)).filter((b) => daysUntil(b.nextDue) <= 30).slice(0, 5);
  const f = home.meter ? forecast(home.meter) : null;
  const [speaking, setSpeaking] = useState(false);


  const listen = async () => {
    setSpeaking(true);
    try {
      await say(digestSpeech(traps, lang), lang);
    } catch (e) {
      Alert.alert("", (e as Error).message);
    } finally {
      setSpeaking(false);
    }
  };

  const empty = home.bills.length === 0 && !home.meter;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: top, paddingHorizontal: S.page, paddingBottom: TAB_BAR_SPACE }} contentInsetAdjustmentBehavior="never">
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <Eyebrow>{home.profile.name ? L(lang, `வணக்கம், ${home.profile.name}`, `Hello, ${home.profile.name}`) : t(lang, "tagline")}</Eyebrow>
            <Text style={[T.largeTitle, { marginTop: 2 }]}>{t(lang, "appName")}</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <IconButton icon="calendar" label={L(lang, "காலண்டர்", "Calendar")} onPress={() => router.push("/calendar")} />
            <IconButton icon="bubble.left.and.text.bubble.right.fill" label={L(lang, "கேளுங்கள்", "Ask")} onPress={() => router.push("/ask")} />
          </View>
        </View>

        {empty ? (
          <Card style={{ marginTop: 22, gap: 12 }}>
            <Text style={T.title}>{t(lang, "emptyTitle")}</Text>
            <Text style={[T.body, { color: C.muted }]}>{t(lang, "emptyBody")}</Text>
            <Button kind="primary" icon="plus" label={t(lang, "addBill")} onPress={() => router.push("/add")} style={{ marginTop: 6 }} />
            <Button kind="ghost" label={t(lang, "sample")} onPress={() => setHome(sampleHome(lang))} />
          </Card>
        ) : (
          <>
            {/* Summary cards (Subo overview pattern). Yellow only because this IS the money at risk. */}
            <View style={{ flexDirection: "row", gap: S.gap, marginTop: 22 }}>
              <Card style={{ flex: 1.45 }}>
                <Eyebrow>{t(lang, "atRisk")}</Eyebrow>
                <Text style={[T.numeral, { color: total > 0 ? C.yellow : C.text, marginTop: 8 }]} adjustsFontSizeToFit numberOfLines={1}>
                  {rupees(total)}
                </Text>
                <Text style={[T.small, { color: C.text }]}>{traps.length ? t(lang, "trapsFound", { n: traps.length }) : t(lang, "noTraps")}</Text>
                {kept > 0 ? <Text style={[T.small, { color: C.good, marginTop: 4 }]}>{L(lang, `இதுவரை ${rupees(kept)} மிச்சம்`, `${rupees(kept)} kept so far`)}</Text> : null}
              </Card>
              <View style={{ flex: 1, gap: S.gap }}>
                <Card style={{ flex: 1, justifyContent: "center" }}>
                  <Eyebrow>{t(lang, "perMonth")}</Eyebrow>
                  <Text style={[T.title, { marginTop: 6, fontVariant: ["tabular-nums"] }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                  {rupees(monthly)}
                </Text>
                </Card>
                <Card style={{ flex: 1, justifyContent: "center" }}>
                  <Eyebrow>{t(lang, "active")}</Eyebrow>
                  <Text style={[T.title, { marginTop: 6 }]}>{home.bills.length}</Text>
                </Card>
              </View>
            </View>

            <View style={{ flexDirection: "row", gap: S.gap, marginTop: S.gap }}>
              <Button kind="primary" icon="plus" label={t(lang, "addBill")} onPress={() => router.push("/add")} style={{ flex: 1 }} />
              <Button icon="speaker.wave.2.fill" label={t(lang, "listen")} busy={speaking} onPress={listen} style={{ flex: 1 }} />
            </View>

            {toReview.length ? (
              <Card onPress={() => router.push("/bills")} style={{ marginTop: S.gap, flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: C.line }}>
                <Text style={{ fontSize: 26 }}>✍️</Text>
                <View style={{ flex: 1 }}>
                  <Text style={T.label}>{L(lang, `${toReview.length} பில்களைச் சரிபாருங்கள்`, `Check ${toReview.length} bills`)}</Text>
                  <Text style={T.small}>{L(lang, "வழக்கமான விலையும் தோராயமான தேதியும் வைத்துள்ளோம். சரிபார்த்த பிறகே எச்சரிக்கை வரும்.", "We used typical prices and rough dates. Alerts start once you check them.")}</Text>
                </View>
              </Card>
            ) : null}

            {traps.length ? (
              <>
                <SectionHeader title={t(lang, "traps")} right={<Text onPress={() => router.push("/alerts")} style={[T.small, { color: C.text }]}>{L(lang, "எல்லாம் ›", "See all ›")}</Text>} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -S.page }} contentContainerStyle={{ paddingHorizontal: S.page, gap: S.gap }}>
                  {traps.map((tr) => (
                    <TrapCard key={tr.id} trap={tr} lang={lang} width={270} />
                  ))}
                </ScrollView>
              </>
            ) : null}

            <SectionHeader title={t(lang, "electricity")} />
            {f ? (
              <Card onPress={() => router.push("/meter")}>
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
                  <Text style={T.numeral}>{Math.round(f.used)}</Text>
                  <Text style={[T.body, { color: C.muted }]}>{t(lang, "of500")}</Text>
                </View>
                <CliffBar f={f} lang={lang} />
              </Card>
            ) : (
              <Card onPress={() => router.push("/meter")} style={{ gap: 8 }}>
                <Text style={T.label}>{t(lang, "setupMeter")}</Text>
                <Text style={T.small}>{t(lang, "setupMeterBody")}</Text>
              </Card>
            )}

            {upNext.length ? (
              <>
                <SectionHeader title={t(lang, "upNext")} />
                <View style={{ gap: 10 }}>
                  {upNext.map((b) => (
                    <BillRow key={b.id} bill={b} lang={lang} />
                  ))}
                </View>
              </>
            ) : null}
          </>
        )}
        <Eyebrow style={{ textAlign: "center", marginTop: 30, color: C.faint }}>{t(lang, "poweredBy")}</Eyebrow>
      </ScrollView>
      <StatusFade />
    </View>
  );
}
