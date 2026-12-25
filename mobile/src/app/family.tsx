import { useMemo, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import { digestSpeech, digestText } from "@/lib/digest";
import { newId, setHome, useHome } from "@/lib/store";
import { activeTraps } from "@/lib/traps";
import type { Lang, Member } from "@/lib/types";
import { Button, Card, Chip, Eyebrow, L, inputStyle } from "@/ui/kit";
import { C, S, T } from "@/ui/theme";

/** Family: who gets the WhatsApp alerts, in which language. */
export default function FamilyScreen() {
  const home = useHome();
  const { lang, members } = home;
  const insets = useSafeAreaInsets();
  const traps = useMemo(() => activeTraps(home), [home]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [mLang, setMLang] = useState<Lang>("ta");
  const [relation, setRelation] = useState<Member["relation"]>("parent");
  const [sending, setSending] = useState<string | null>(null);

  const add = () => {
    const num = phone.replace(/[^\d+]/g, "");
    if (!/^\+\d{10,15}$/.test(num)) return Alert.alert("", L(lang, "+91 உடன் முழு எண்ணை உள்ளிடுங்கள்.", "Enter the full number starting with +91."));
    setHome((h) => ({ ...h, members: [...h.members, { id: newId(), name: name.trim() || num, whatsapp: num, lang: mLang, relation }], whatsapp: h.whatsapp || num }));
    setName("");
    setPhone("");
  };

  const test = async (m: Member) => {
    setSending(m.id);
    try {
      const r = await api.whatsapp(m.whatsapp, digestText(traps, m.lang), { text: digestSpeech(traps, m.lang), lang: m.lang });
      setHome((h) => ({ ...h, notified: { ...h.notified, ...Object.fromEntries(traps.map((x) => [x.id, today()])) } }));
      Alert.alert(L(lang, "அனுப்பப்பட்டது", "Sent"), r.voice ? L(lang, "செய்தியும் குரல் பதிவும்.", "Text and a voice note.") : L(lang, "செய்தி அனுப்பப்பட்டது.", "Text sent."));
    } catch (e) {
      Alert.alert("", (e as Error).message);
    } finally {
      setSending(null);
    }
  };

  const rel = (r: Member["relation"]) => (r === "parent" ? L(lang, "பெற்றோர்", "Parent") : r === "self" ? L(lang, "நான்", "Me") : L(lang, "குடும்பம்", "Family"));

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 56, paddingHorizontal: S.page, paddingBottom: 40, gap: S.gap }} keyboardShouldPersistTaps="handled">
        <Text style={T.largeTitle}>{L(lang, "குடும்பம்", "Family")}</Text>
        <Text style={[T.body, { color: C.muted }]}>{L(lang, "இவர்களுக்கு வாட்ஸ்அப்பில் எச்சரிக்கையும் குரல் பதிவும் போகும்.", "These people get WhatsApp alerts with a voice note.")}</Text>

        {members.map((m) => (
          <Card key={m.id} style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View>
                <Text style={T.label}>{m.name}</Text>
                <Text style={T.small}>
                  {m.whatsapp} · {rel(m.relation)} · {m.lang === "ta" ? "தமிழ்" : "English"}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button icon="paperplane.fill" label={L(lang, "சோதனை அனுப்பு", "Send test")} busy={sending === m.id} onPress={() => test(m)} style={{ flex: 1, minHeight: 46 }} />
              <Button
                kind="ghost"
                label={L(lang, "நீக்கு", "Remove")}
                onPress={() => setHome((h) => ({ ...h, members: h.members.filter((x) => x.id !== m.id) }))}
                style={{ minHeight: 46 }}
              />
            </View>
          </Card>
        ))}

        <Card style={{ gap: 12 }}>
          <Eyebrow>{L(lang, "புதியவரைச் சேர்க்க", "Add someone")}</Eyebrow>
          <TextInput value={name} onChangeText={setName} placeholder={L(lang, "பெயர்", "Name")} placeholderTextColor={C.faint} style={inputStyle} />
          <TextInput value={phone} onChangeText={setPhone} placeholder="+91 98765 43210" placeholderTextColor={C.faint} keyboardType="phone-pad" style={inputStyle} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Chip label={rel("parent")} on={relation === "parent"} onPress={() => setRelation("parent")} />
            <Chip label={rel("family")} on={relation === "family"} onPress={() => setRelation("family")} />
            <Chip label={rel("self")} on={relation === "self"} onPress={() => setRelation("self")} />
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label="தமிழ்" on={mLang === "ta"} onPress={() => setMLang("ta")} />
            <Chip label="English" on={mLang === "en"} onPress={() => setMLang("en")} />
          </View>
          <Button kind="primary" icon="plus" label={L(lang, "சேர்", "Add")} onPress={add} />
        </Card>

        <Card style={{ gap: 6 }}>
          <Eyebrow>{L(lang, "முதல் முறை மட்டும்", "One-time setup")}</Eyebrow>
          <Text style={T.small}>
            {L(
              lang,
              "ஒவ்வொருவரும் தங்கள் போனிலிருந்து +1 415 523 8886 எண்ணுக்கு Twilio காட்டும் “join <குறியீடு>” செய்தியை அனுப்ப வேண்டும். பிறகு 24 மணி நேரத்துக்குள் எச்சரிக்கைகள் போகும் (சோதனை சேவையின் விதி).",
              "Each person sends the “join <code>” message shown in Twilio to +1 415 523 8886 from their phone. Alerts then reach them within 24 hours of their last message (a sandbox rule).",
            )}
          </Text>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
