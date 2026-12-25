import { useMemo, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from "react-native";

import { API_URL, api } from "@/lib/api";
import { today } from "@/lib/dates";
import { digestSpeech, digestText } from "@/lib/digest";
import { t } from "@/lib/i18n";
import { sampleHome, setHome, setLang, useHome } from "@/lib/store";
import { findTraps } from "@/lib/traps";
import { Button, Card, Chip, Eyebrow, SectionHeader, inputStyle, useTopPad } from "@/ui/kit";
import { C, S, T } from "@/ui/theme";

export default function SettingsScreen() {
  const home = useHome();
  const { lang } = home;
  const top = useTopPad();
  const traps = useMemo(() => findTraps(home), [home]);
  const [phone, setPhone] = useState(home.whatsapp);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    const to = phone.replace(/[^\d+]/g, "");
    if (!/^\+\d{10,15}$/.test(to)) {
      Alert.alert("", lang === "ta" ? "+91 உடன் முழு எண்ணை உள்ளிடுங்கள்." : "Enter the full number starting with +91.");
      return;
    }
    setHome((h) => ({ ...h, whatsapp: to }));
    setBusy(true);
    try {
      const r = await api.whatsapp(to, digestText(traps, lang), { text: digestSpeech(traps, lang), lang });
      const stamp = today();
      setHome((h) => ({ ...h, notified: { ...h.notified, ...Object.fromEntries(traps.map((x) => [x.id, stamp])) } }));
      Alert.alert(t(lang, "sent"), r.voice ? (lang === "ta" ? "செய்தியும் குரல் பதிவும் அனுப்பப்பட்டன." : "Text and voice note sent.") : "");
    } catch (e) {
      Alert.alert("", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: top, paddingHorizontal: S.page, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={T.largeTitle}>{t(lang, "settings")}</Text>

        <SectionHeader title={t(lang, "language")} />
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Chip label="தமிழ்" on={lang === "ta"} onPress={() => setLang("ta")} />
          <Chip label="English" on={lang === "en"} onPress={() => setLang("en")} />
        </View>

        <SectionHeader title={t(lang, "whatsapp")} />
        <Card style={{ gap: 12 }}>
          <Text style={T.small}>{t(lang, "whatsappBody")}</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder={t(lang, "phone")}
            placeholderTextColor={C.faint}
            keyboardType="phone-pad"
            autoComplete="tel"
            style={inputStyle}
          />
          <Button kind="primary" icon="paperplane.fill" label={t(lang, "sendNow")} busy={busy} onPress={send} />
        </Card>

        <SectionHeader title={t(lang, "server")} />
        <Card style={{ gap: 6 }}>
          <Eyebrow>EXPO_PUBLIC_API_URL</Eyebrow>
          <Text style={[T.small, { color: API_URL ? C.text : C.late }]} selectable>
            {API_URL || (lang === "ta" ? "அமைக்கப்படவில்லை" : "Not set")}
          </Text>
        </Card>

        <View style={{ gap: 10, marginTop: 26 }}>
          <Button label={t(lang, "sample")} onPress={() => setHome(sampleHome(lang))} />
          <Button
            kind="ghost"
            label={t(lang, "clear")}
            onPress={() =>
              Alert.alert(t(lang, "clear"), "", [
                { text: t(lang, "cancel"), style: "cancel" },
                { text: t(lang, "delete"), style: "destructive", onPress: () => setHome((h) => ({ ...h, bills: [], meter: null, notified: {} })) },
              ])
            }
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
