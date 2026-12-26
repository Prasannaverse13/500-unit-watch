import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { API_URL } from "@/lib/api";
import { useHome } from "@/lib/store";
import { Card, Eyebrow, L, Mark } from "@/ui/kit";
import { C, S, T } from "@/ui/theme";
import { pick } from "@/lib/tr";

const SARVAM = [
  { name: "Sarvam Vision", ta: "பில், SMS, மீட்டர் புகைப்படங்களைப் படிக்கிறது", en: "Reads bills, SMS and meter photos" },
  { name: "Saaras v4", ta: "தமிழில் சொல்வதைப் புரிந்துகொள்கிறது", en: "Understands what you say in 11 Indian languages" },
  { name: "Sarvam 105B", ta: "பில்களைப் பற்றிய கேள்விகளுக்குப் பதில், சேமிப்புத் திட்டம்", en: "Answers questions, writes saving plans" },
  { name: "Sarvam Prism", ta: "500 யூனிட்டைத் தாண்டும் வாய்ப்பைக் கணிக்கிறது", en: "Predicts the chance of crossing 500 units" },
  { name: "Bulbul v4", ta: "எச்சரிக்கைகளைத் தமிழில் பேசுகிறது", en: "Speaks alerts in 11 Indian languages" },
  { name: "Sarvam Translate", ta: "ஆப்பை 11 இந்திய மொழிகளில் காட்டுகிறது", en: "Puts the whole app in 11 Indian languages" },
];

/** About and privacy: what Kaval does, what leaves the phone, and which Sarvam models power it. */
export default function AboutScreen() {
  const { lang } = useHome();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 56, paddingHorizontal: S.page, paddingBottom: 40, gap: S.gap }}>
      <View style={{ alignItems: "center", gap: 12, marginBottom: 8 }}>
        <Mark size={64} />
        <Text style={T.title}>{L(lang, "காவல்", "Kaval")}</Text>
        <Eyebrow>v1.0 · Sarvam Year-End Hackathon</Eyebrow>
      </View>

      <Card style={{ gap: 8 }}>
        <Eyebrow>{L(lang, "தனியுரிமை", "Privacy")}</Eyebrow>
        <Text style={T.body}>
          {L(
            lang,
            "கணக்கு இல்லை. பில்கள், மீட்டர் அளவுகள், குடும்ப எண்கள் இந்த போனில் சேமிக்கப்படுகின்றன. “வாட்ஸ்அப்பை இணை” இயக்கினால் மட்டும், எச்சரிக்கைகள் அனுப்ப ஒரு நகல் Kaval சர்வரில் வைக்கப்படும்; துண்டித்தால் அழியும்.",
            "No account. Bills, meter readings and family numbers are stored on this phone. Only if you turn on “Connect WhatsApp” does the Kaval server keep a copy to send alerts; disconnecting deletes it.",
          )}
        </Text>
        <Text style={T.small}>
          {L(
            lang,
            "நீங்கள் அனுப்பும் புகைப்படம், குரல் அல்லது கேள்வி மட்டும் Kaval சர்வர் வழியாக Sarvam AI-க்குப் படிக்கச் செல்லும். வாட்ஸ்அப் செய்திகள் Meta வழியாகப் போகும். சர்வர் அவற்றைச் சேமிப்பதில்லை.",
            "Only a photo, voice note or question you choose to send goes through the Kaval server to Sarvam AI to be read. WhatsApp messages go through Meta. The server doesn't save them.",
          )}
        </Text>
      </Card>

      <Card style={{ gap: 12 }}>
        <Eyebrow>{L(lang, "Sarvam AI மூலம் இயங்குகிறது", "Powered by Sarvam AI")}</Eyebrow>
        {SARVAM.map((s) => (
          <View key={s.name} style={{ gap: 2 }}>
            <Text style={T.label}>{s.name}</Text>
            <Text style={T.small}>{pick(s, lang)}</Text>
          </View>
        ))}
      </Card>

      <Card style={{ gap: 6 }}>
        <Eyebrow>{L(lang, "மின் கட்டண விகிதம்", "Electricity tariff")}</Eyebrow>
        <Text style={T.small}>
          {L(
            lang,
            "TNPDCL 2025-26 வீட்டு (LT-IA) மானியத்துக்குப் பிந்தைய விகிதங்கள். 500 யூனிட் = ₹1,805, 501 யூனிட் = ₹2,048.40. சமீபத்திய TNERC உத்தரவுடன் சரிபாருங்கள்.",
            "TNPDCL 2025-26 domestic (LT-IA) rates after subsidy. 500 units = ₹1,805, 501 units = ₹2,048.40. Check against the latest TNERC order.",
          )}
        </Text>
      </Card>

      <Card style={{ gap: 6 }}>
        <Eyebrow>{L(lang, "சர்வர்", "Server")}</Eyebrow>
        <Text style={[T.small, { color: API_URL ? C.text : C.late }]} selectable>
          {API_URL || L(lang, "அமைக்கப்படவில்லை", "Not set")}
        </Text>
      </Card>
    </ScrollView>
  );
}
