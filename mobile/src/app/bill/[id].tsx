import { L , pick } from "@/lib/tr";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { daysUntil, relDays, shortDate } from "@/lib/dates";
import { CATEGORY, CYCLE, t } from "@/lib/i18n";
import { markPaid, markUsed, removeBill, useHome } from "@/lib/store";
import { findTraps } from "@/lib/traps";
import { Avatar, Button, Card, Dot, Eyebrow, dayColor, rupees } from "@/ui/kit";
import { TrapCard } from "@/ui/parts";
import { C, S, T } from "@/ui/theme";


export default function BillScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const home = useHome();
  const { lang } = home;
  const insets = useSafeAreaInsets();
  const bill = home.bills.find((b) => b.id === id);
  const traps = useMemo(() => findTraps(home).filter((x) => x.billId === id), [home, id]);

  if (!bill) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }}>
        <Text style={T.body}>—</Text>
      </View>
    );
  }

  const days = daysUntil(bill.nextDue);
  const idle = bill.lastUsed ? -daysUntil(bill.lastUsed) : null;

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 56, paddingHorizontal: S.page, paddingBottom: 40, gap: S.gap }}>
      <View style={{ alignItems: "center", gap: 10, marginBottom: 8 }}>
        <Avatar name={bill.name} category={bill.category} size={72} />
        <Text style={[T.title, { textAlign: "center" }]}>{bill.name}</Text>
        <Eyebrow>
          {pick(CATEGORY[bill.category], lang)} · {pick(CYCLE[bill.cycle], lang)}
        </Eyebrow>
        <Text style={[T.numeral, { marginTop: 4 }]}>{rupees(bill.amount)}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Dot color={dayColor(days)} />
          <Text style={[T.body, { color: C.text }]}>
            {shortDate(bill.nextDue, lang)} · {relDays(days, lang)}
          </Text>
        </View>
      </View>

      {bill.needsReview ? (
        <Card onPress={() => router.push({ pathname: "/add", params: { id: bill.id } })} style={{ borderWidth: 1, borderColor: C.soon, gap: 4 }}>
          <Text style={T.label}>{L(lang, "இந்தத் தொகை வழக்கமான விலை", "This is a typical price")}</Text>
          <Text style={T.small}>{L(lang, "உங்கள் உண்மையான தொகையைப் போட, இங்கே தொடுங்கள்.", "Tap to put in your real amount.")}</Text>
        </Card>
      ) : null}

      {bill.subscription ? (
        <Button kind="ghost" icon="xmark.circle" label={L(lang, "எப்படி ரத்து செய்வது", "How to cancel")} onPress={() => router.push(`/cancel/${bill.id}`)} />
      ) : null}

      {traps.map((tr) => (
        <TrapCard key={tr.id} trap={tr} lang={lang} />
      ))}

      {bill.subscription ? (
        <Card style={{ gap: 10 }}>
          <Eyebrow>{t(lang, "lastUsed")}</Eyebrow>
          <Text style={T.body}>{idle === null ? t(lang, "never") : idle <= 0 ? relDays(0, lang) : L(lang, `${idle} நாள் முன்பு`, `${idle} days ago`)}</Text>
          <Button icon="hand.thumbsup.fill" label={t(lang, "usedToday")} onPress={() => markUsed(bill.id)} />
        </Card>
      ) : (
        <Button kind="primary" icon="checkmark.circle.fill" label={t(lang, "markPaid")} onPress={() => markPaid(bill.id)} />
      )}

      {bill.history.length ? (
        <Card style={{ gap: 8 }}>
          <Eyebrow>{t(lang, "history")}</Eyebrow>
          {[...bill.history].reverse().map((h, i) => (
            <View key={i} style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={T.small}>{shortDate(h.date, lang)}</Text>
              <Text style={[T.body, { fontVariant: ["tabular-nums"] }]}>{rupees(h.amount)}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      <Button icon="pencil" label={L(lang, "திருத்த", "Edit")} onPress={() => router.push({ pathname: "/add", params: { id: bill.id } })} />
      <Button
        kind="ghost"
        label={t(lang, "delete")}
        onPress={() =>
          Alert.alert(bill.name, "", [
            { text: t(lang, "cancel"), style: "cancel" },
            {
              text: t(lang, "delete"),
              style: "destructive",
              onPress: () => {
                removeBill(bill.id);
                router.back();
              },
            },
          ])
        }
      />
    </ScrollView>
  );
}
