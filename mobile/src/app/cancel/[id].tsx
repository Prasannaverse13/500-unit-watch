import { tr } from "@/lib/tr";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { say } from "@/lib/api";
import { cancelSteps } from "@/lib/catalog";
import { cancelSubscription, useHome } from "@/lib/store";
import { PER_YEAR } from "@/lib/traps";
import { Avatar, Button, Card, Eyebrow, L, rupees } from "@/ui/kit";
import { C, R, S, T } from "@/ui/theme";

/** Step-by-step cancel guide for a subscription, read aloud on request. */
export default function CancelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { bills, lang } = useHome();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const bill = bills.find((b) => b.id === id);
  if (!bill) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  const guide = cancelSteps(bill);
  const steps: string[] = lang === "ta" ? guide.steps.ta : guide.steps.en.map((s) => tr(s, lang));
  const yearly = bill.amount * PER_YEAR[bill.cycle];

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 56, paddingHorizontal: S.page, paddingBottom: 40, gap: S.gap }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <Avatar name={bill.name} category={bill.category} size={56} />
        <View style={{ flex: 1 }}>
          <Eyebrow>{L(lang, "ரத்து செய்வது எப்படி", "How to cancel")}</Eyebrow>
          <Text style={T.title}>{bill.name}</Text>
        </View>
      </View>

      <Card style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={T.body}>{L(lang, "ரத்து செய்தால் வருடத்துக்கு", "Cancel and keep, per year")}</Text>
        <Text style={{ fontSize: 26, fontWeight: "500", color: C.yellow }}>{rupees(yearly)}</Text>
      </Card>

      <View style={{ gap: 10 }}>
        {steps.map((s, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 14, backgroundColor: C.card, borderRadius: R.card, padding: 16 }}>
            <View style={{ width: 32, height: 32, borderRadius: 32, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" }}>
              <Text style={[T.label, { fontSize: 16 }]}>{i + 1}</Text>
            </View>
            <Text style={[T.body, { flex: 1 }]}>{s}</Text>
          </View>
        ))}
      </View>
      <Text style={T.small}>
        {guide.source
          ? L(lang, "ஆப்களின் மெனு மாறலாம். கிடைக்கவில்லை என்றால் Help-இல் “cancel” என்று தேடுங்கள்.", "Apps move their menus. If you can't find it, search “cancel” in the app's Help.")
          : L(lang, "இந்த சேவைக்கு தனி வழிகாட்டி இல்லை; பொதுவான படிகள் இவை.", "No specific guide for this service; these are the usual steps.")}
      </Text>

      <Button
        icon="speaker.wave.2.fill"
        label={L(lang, "படிகளைக் கேளுங்கள்", "Read the steps aloud")}
        busy={busy}
        onPress={async () => {
          setBusy(true);
          await say(steps.join(" "), lang).catch((e) => Alert.alert("", (e as Error).message));
          setBusy(false);
        }}
      />
      <Button
        kind="primary"
        icon="checkmark.circle.fill"
        label={L(lang, "ரத்து செய்துவிட்டேன்", "I cancelled it")}
        onPress={() =>
          Alert.alert(bill.name, L(lang, `பட்டியலிலிருந்து நீக்கி, ${rupees(yearly)} மிச்சமாகக் கணக்கிடவா?`, `Remove it and count ${rupees(yearly)} as kept?`), [
            { text: L(lang, "இல்லை", "No"), style: "cancel" },
            {
              text: L(lang, "ஆம்", "Yes"),
              onPress: () => {
                cancelSubscription(bill.id, yearly, bill.name);
                router.replace("/alerts");
              },
            },
          ])
        }
      />
    </ScrollView>
  );
}
