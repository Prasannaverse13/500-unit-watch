import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Platform, ScrollView, Text, View } from "react-native";

import { say } from "@/lib/api";
import { daysUntil } from "@/lib/dates";
import { digestSpeech } from "@/lib/digest";
import { forecast } from "@/lib/forecast";
import { t } from "@/lib/i18n";
import { sampleHome, setHome, setLang, useHome } from "@/lib/store";
import { findTraps, monthlyCost, totalAtRisk } from "@/lib/traps";
import { Button, Card, Chip, Eyebrow, SectionHeader, rupees, useTopPad } from "@/ui/kit";
import { BillRow, CliffBar, TrapCard } from "@/ui/parts";
import { C, S, T } from "@/ui/theme";

export default function HomeScreen() {
  const home = useHome();
  const { lang } = home;
  const top = useTopPad();
  const traps = useMemo(() => findTraps(home), [home]);
  const total = totalAtRisk(traps);
  const monthly = home.bills.reduce((s, b) => s + monthlyCost(b), 0);
  const upNext = [...home.bills].sort((a, b) => a.nextDue.localeCompare(b.nextDue)).filter((b) => daysUntil(b.nextDue) <= 30).slice(0, 5);
  const f = home.meter ? forecast(home.meter) : null;
  const [speaking, setSpeaking] = useState(false);

  // Web demo link: /?sample loads the sample household (handy for judges and screenshots).
  useEffect(() => {
    if (Platform.OS === "web" && typeof location !== "undefined") {
      const q = new URLSearchParams(location.search);
      if (q.has("sample")) setHome(sampleHome(q.get("lang") === "en" ? "en" : "ta"));
    }
  }, []);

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
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: top, paddingHorizontal: S.page, paddingBottom: 40 }} contentInsetAdjustmentBehavior="never">
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View>
          <Text style={T.largeTitle}>{t(lang, "appName")}</Text>
          <Eyebrow style={{ marginTop: 2 }}>{t(lang, "tagline")}</Eyebrow>
        </View>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Chip label="த" on={lang === "ta"} onPress={() => setLang("ta")} />
          <Chip label="EN" on={lang === "en"} onPress={() => setLang("en")} />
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
            <Card style={{ flex: 1.6 }}>
              <Eyebrow>{t(lang, "atRisk")}</Eyebrow>
              <Text style={[T.numeral, { color: total > 0 ? C.yellow : C.text, marginTop: 8 }]} adjustsFontSizeToFit numberOfLines={1}>
                {rupees(total)}
              </Text>
              <Text style={[T.small, { color: C.text }]}>{traps.length ? t(lang, "trapsFound", { n: traps.length }) : t(lang, "noTraps")}</Text>
            </Card>
            <View style={{ flex: 1, gap: S.gap }}>
              <Card style={{ flex: 1, justifyContent: "center" }}>
                <Eyebrow>{t(lang, "perMonth")}</Eyebrow>
                <Text style={[T.title, { marginTop: 6, fontVariant: ["tabular-nums"] }]}>{rupees(monthly)}</Text>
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

          {traps.length ? (
            <>
              <SectionHeader title={t(lang, "traps")} />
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
  );
}
