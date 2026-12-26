import { router } from "expo-router";
import { Alert, ScrollView, Text, View } from "react-native";

import { DEFAULT_PREFS, sampleHome, setHome, setLang, useHome } from "@/lib/store";
import { disconnect } from "@/lib/sync";
import { savedTotal } from "@/lib/traps";
import { Card, Divider, Eyebrow, L, LangPicker, Mark, Row, rupees, useTopPad, StatusFade, TAB_BAR_SPACE } from "@/ui/kit";
import { C, S, T } from "@/ui/theme";

/** "Me": profile, family, reminders, language, and app info, as grouped rows. */
export default function MeScreen() {
  const home = useHome();
  const { lang, profile, members, prefs, sync } = home;
  const joinedNames = (sync?.phones ?? []).map((p) => members.find((m) => m.whatsapp.replace(/\D/g, "") === p)?.name ?? `+${p}`);
  const familySub = sync
    ? joinedNames.length
      ? `${L(lang, "✓ வாட்ஸ்அப் இணைந்தது", "✓ WhatsApp connected")} · ${joinedNames.join(", ")}`
      : L(lang, "✓ வாட்ஸ்அப் இணைந்தது · இன்னும் யாரும் சேரவில்லை", "✓ WhatsApp connected · nobody joined yet")
    : members.length
      ? members.map((m) => m.name).join(", ")
      : L(lang, "யாரும் சேர்க்கப்படவில்லை", "Nobody added yet");
  const top = useTopPad();
  const fmtHour = (h: number) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? "AM" : "PM"}`;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: top, paddingHorizontal: S.page, paddingBottom: TAB_BAR_SPACE, gap: S.gap }}>
        <Text style={T.largeTitle}>{L(lang, "நான்", "Me")}</Text>

        <Card style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <View style={{ width: 60, height: 60, borderRadius: 60, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 26, fontWeight: "600", color: C.text }}>{(profile.name || "K").slice(0, 1).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={T.title}>{profile.name || L(lang, "என் வீடு", "My home")}</Text>
            <Text style={T.small}>
              {home.bills.length} {L(lang, "பில்கள்", "bills")} · {L(lang, "மிச்சம்", "kept")} {rupees(savedTotal(home))}
            </Text>
          </View>
        </Card>

        <Card style={{ paddingVertical: 6 }}>
          <Row icon="person.2.fill" title={L(lang, "குடும்பம், வாட்ஸ்அப்", "Family & WhatsApp")} subtitle={familySub} onPress={() => router.push("/family")} />
          <Divider />
          <Row icon="bell.fill" title={L(lang, "நினைவூட்டல்கள்", "Reminders")} subtitle={L(lang, `${fmtHour(prefs.reminderHour)}, ${prefs.daysBefore} நாள் முன்`, `${fmtHour(prefs.reminderHour)}, ${prefs.daysBefore} day${prefs.daysBefore > 1 ? "s" : ""} before`)} onPress={() => router.push("/reminders")} />
          <Divider />
          <Row icon="calendar" title={L(lang, "பில் காலண்டர்", "Bill calendar")} onPress={() => router.push("/calendar")} />
          <Divider />
          <Row icon="bolt.fill" title={L(lang, "மின் மீட்டர்", "Electricity meter")} subtitle={home.meter ? L(lang, "கண்காணிக்கிறது", "Being watched") : L(lang, "அமைக்கவில்லை", "Not set up")} onPress={() => router.push("/meter")} />
          <Divider />
          <Row icon="bubble.left.and.text.bubble.right.fill" title={L(lang, "காவலிடம் கேளுங்கள்", "Ask Kaval")} onPress={() => router.push("/ask")} />
        </Card>

        <Eyebrow style={{ marginTop: 8 }}>{L(lang, "மொழி", "Language")}</Eyebrow>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <LangPicker value={lang} onChange={setLang} />
        </View>

        <Card style={{ paddingVertical: 6, marginTop: 8 }}>
          <Row icon="info.circle.fill" title={L(lang, "தனியுரிமை, பற்றி", "Privacy & about")} onPress={() => router.push("/about")} />
          <Divider />
          <Row icon="sparkles" title={L(lang, "மாதிரி வீட்டைக் காட்ட", "Load a sample home")} subtitle={L(lang, "எல்லா அம்சங்களையும் பார்க்க", "See every feature at once")} onPress={() => setHome(sampleHome(lang))} />
          <Divider />
          <Row
            icon="arrow.counterclockwise"
            title={L(lang, "எல்லாவற்றையும் அழி", "Reset the app")}
            subtitle={L(lang, "முதலிலிருந்து தொடங்கு", "Start again from onboarding")}
            danger
            onPress={() =>
              Alert.alert(L(lang, "எல்லாவற்றையும் அழிக்கவா?", "Delete everything?"), L(lang, "பில்கள், மீட்டர், குடும்ப எண்கள் அனைத்தும் இந்த போனிலிருந்து நீக்கப்படும்.", "Bills, meter and family numbers will be removed from this phone."), [
                { text: L(lang, "ரத்து", "Cancel"), style: "cancel" },
                {
                  text: L(lang, "அழி", "Delete"),
                  style: "destructive",
                  onPress: () => {
                    disconnect().catch(() => {});
                    setHome((h) => ({ ...h, onboarded: false, bills: [], meter: null, members: [], trapState: {}, wins: [], chat: [], notified: {}, prefs: DEFAULT_PREFS, profile: { name: "", mode: "both" }, whatsapp: "", sync: undefined }));
                    router.replace("/onboarding");
                  },
                },
              ])
            }
          />
        </Card>

        <View style={{ alignItems: "center", gap: 8, marginTop: 18 }}>
          <Mark size={28} />
          <Eyebrow style={{ color: C.faint }}>{L(lang, "Sarvam AI மூலம் இயங்குகிறது", "Powered by Sarvam AI")}</Eyebrow>
        </View>
      </ScrollView>
      <StatusFade />
    </View>
  );
}
