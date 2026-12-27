import { useMemo, useState } from "react";
import { Alert, KeyboardAvoidingView, Linking, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import { digestSpeech, digestText } from "@/lib/digest";
import { openWhatsApp } from "@/lib/share";
import { newId, setHome, useHome } from "@/lib/store";
import { connect, disconnect, joinLink, joinText, syncNow } from "@/lib/sync";
import { activeTraps } from "@/lib/traps";
import type { Lang, Member } from "@/lib/types";
import { Button, Card, Chip, Eyebrow, L, LangPicker, inputStyle } from "@/ui/kit";
import { langInfo } from "@/lib/langs";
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

  const sync = home.sync;
  const digitsOf = (p: string) => p.replace(/\D/g, "");
  const joined = (m: Member) => !!sync?.phones.includes(digitsOf(m.whatsapp));
  const fmtNum = (d: string) => (d.length === 11 && d.startsWith("1") ? `+1 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7)}` : `+${d}`);

  const doConnect = async () => {
    setSending("connect");
    try {
      const s = await connect();
      if (s.code && s.kaval) await Linking.openURL(joinLink(s.kaval, s.code));
    } catch (e) {
      Alert.alert("", (e as Error).message);
    } finally {
      setSending(null);
    }
  };

  const check = async () => {
    setSending("check");
    try {
      const { bills: n, spends: s } = await syncNow();
      if (n + s === 0) Alert.alert("", L(lang, "வாட்ஸ்அப்பிலிருந்து புதிய பில் இல்லை.", "No new bills from WhatsApp."));
    } catch (e) {
      Alert.alert("", (e as Error).message);
    } finally {
      setSending(null);
    }
  };

  const invite = (m: Member) => {
    if (!sync?.code || !sync.kaval) return;
    const link = joinLink(sync.kaval, sync.code);
    const text =
      L(m.lang, `காவல் பில் எச்சரிக்கைகளை வாட்ஸ்அப்பில் பெற, இந்த இணைப்பைத் தொட்டு “அனுப்பு” அழுத்துங்கள்:\n${link}`, `To get Kaval bill alerts on WhatsApp, tap this link and press send:\n${link}`);
    openWhatsApp(text, m.whatsapp);
  };

  const rel = (r: Member["relation"]) => (r === "parent" ? L(lang, "பெற்றோர்", "Parent") : r === "self" ? L(lang, "நான்", "Me") : L(lang, "குடும்பம்", "Family"));

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 56, paddingHorizontal: S.page, paddingBottom: 40, gap: S.gap }} keyboardShouldPersistTaps="handled">
        <Text style={T.largeTitle}>{L(lang, "குடும்பம்", "Family")}</Text>
        <Text style={[T.body, { color: C.muted }]}>{L(lang, "இவர்களுக்கு வாட்ஸ்அப்பில் எச்சரிக்கையும் குரல் பதிவும் போகும்.", "These people get WhatsApp alerts with a voice note.")}</Text>

        <Card style={{ gap: 12 }}>
          <Eyebrow>{L(lang, "வாட்ஸ்அப் இணைப்பு", "WhatsApp connection")}</Eyebrow>
          {!sync ? (
            <>
              <Text style={T.small}>
                {L(
                  lang,
                  "இணைத்தால்: ஆப் மூடியிருந்தாலும் தினமும் காலை எச்சரிக்கை குரல் பதிவுடன் வாட்ஸ்அப்பில் வரும். காவல் எண்ணுக்கு அனுப்பும் பில் புகைப்படங்கள் இங்கே தானாகச் சேரும்.",
                  "Once connected, alerts come on WhatsApp every morning with a voice note, even when the app is closed. Bill photos sent to the Kaval number appear here by themselves.",
                )}
              </Text>
              <Text style={[T.small, { color: C.faint }]}>
                {L(lang, "இதற்காக உங்கள் பில்களின் நகல் காவல் சர்வரில் வைக்கப்படும். துண்டித்தால் அழிக்கப்படும்.", "For this, a copy of your bills is kept on the Kaval server. Disconnecting deletes it.")}
              </Text>
              <Button kind="primary" icon="link" label={L(lang, "வாட்ஸ்அப்பை இணை", "Connect WhatsApp")} busy={sending === "connect"} onPress={doConnect} style={{ minHeight: 50 }} />
            </>
          ) : (
            <>
              <View style={{ gap: 4 }}>
                <Text style={T.small}>{L(lang, "காவல் எண்", "Kaval number")}</Text>
                <Text style={T.label}>{sync.kaval ? fmtNum(sync.kaval) : "…"}</Text>
              </View>
              <View style={{ gap: 4 }}>
                <Text style={T.small}>{L(lang, "இணைய இந்தச் செய்தியை அனுப்புங்கள்", "To join, a phone sends")}</Text>
                <Text style={[T.title, { letterSpacing: 1 }]}>{sync.code ? joinText(sync.code) : "…"}</Text>
              </View>
              <Text style={T.small}>
                {sync.phones.length
                  ? `${L(lang, "இணைந்தவர்கள்", "Joined")}: ${sync.phones.map((p) => members.find((m) => digitsOf(m.whatsapp) === p)?.name ?? fmtNum(p)).join(", ")}`
                  : L(lang, "இன்னும் யாரும் இணையவில்லை.", "Nobody has joined yet.")}
              </Text>
              {sync.code && sync.kaval ? (
                <Button kind="primary" icon="message.fill" label={L(lang, "இந்த போனிலிருந்து இணை", "Join from this phone")} onPress={() => Linking.openURL(joinLink(sync.kaval!, sync.code!))} style={{ minHeight: 50 }} />
              ) : null}
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button icon="arrow.down.circle" label={L(lang, "பில்களைப் பார்", "Check for bills")} busy={sending === "check"} onPress={check} style={{ flex: 1, minHeight: 46 }} />
                <Button
                  kind="ghost"
                  label={L(lang, "துண்டி", "Disconnect")}
                  onPress={() =>
                    Alert.alert(L(lang, "துண்டிக்கவா?", "Disconnect WhatsApp?"), L(lang, "சர்வரில் உள்ள நகல் அழிக்கப்படும். தானியங்கி எச்சரிக்கைகள் நிற்கும்.", "The server copy is deleted and automatic alerts stop."), [
                      { text: L(lang, "ரத்து", "Cancel"), style: "cancel" },
                      { text: L(lang, "துண்டி", "Disconnect"), style: "destructive", onPress: () => disconnect().catch((e) => Alert.alert("", (e as Error).message)) },
                    ])
                  }
                  style={{ minHeight: 46 }}
                />
              </View>
            </>
          )}
        </Card>

        {sync?.kaval ? <SendGuide lang={lang} kaval={sync.kaval} /> : null}

        {members.map((m) => (
          <Card key={m.id} style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View>
                <Text style={T.label}>{m.name}</Text>
                <Text style={T.small}>
                  {m.whatsapp} · {rel(m.relation)} · {langInfo(m.lang).native}
                </Text>
                {sync ? (
                  <Text style={[T.small, { color: joined(m) ? C.good : C.faint }]}>
                    {joined(m) ? L(lang, "✓ காவல் எண்ணுடன் இணைந்துள்ளார்", "✓ Joined the Kaval number") : L(lang, "இன்னும் இணையவில்லை", "Not joined yet")}
                  </Text>
                ) : null}
              </View>
            </View>
            {sync && !joined(m) && sync.code ? (
              <Button icon="person.badge.plus" label={L(lang, "இணைய அழைப்பு அனுப்பு", "Send join invite")} onPress={() => invite(m)} style={{ minHeight: 46 }} />
            ) : null}
            <Button
              kind="primary"
              icon="message.fill"
              label={L(lang, "வாட்ஸ்அப்பில் அனுப்பு", "Send on WhatsApp")}
              onPress={() => openWhatsApp(digestText(traps, m.lang), m.whatsapp)}
              style={{ minHeight: 50 }}
            />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button icon="paperplane.fill" label={L(lang, "தானாக அனுப்பு", "Auto-send test")} busy={sending === m.id} onPress={() => test(m)} style={{ flex: 1, minHeight: 46 }} />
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
            <LangPicker value={mLang} onChange={setMLang} />
          </View>
          <Button kind="primary" icon="plus" label={L(lang, "சேர்", "Add")} onPress={add} />
        </Card>

        <Card style={{ gap: 6 }}>
          <Eyebrow>{L(lang, "இரண்டு வழிகள்", "Two ways to send")}</Eyebrow>
          <Text style={T.small}>
            {L(
              lang,
              "“வாட்ஸ்அப்பில் அனுப்பு” செய்தியைத் தயார் செய்து வாட்ஸ்அப்பைத் திறக்கும். நீங்கள் அனுப்பு என்று தட்டினால் போதும்.",
              "“Send on WhatsApp” opens WhatsApp with the message typed in. You just tap send.",
            )}
          </Text>
          <Text style={T.small}>
            {L(
              lang,
              "“தானாக அனுப்பு” காவல் எண்ணிலிருந்து குரல் பதிவுடன் தானே அனுப்பும். அதற்கு, அவர் முதலில் காவல் எண்ணுடன் இணைய வேண்டும் (மேலே உள்ள அழைப்பு).",
              "“Auto-send” sends from the Kaval number by itself, with a voice note. For that, the person first joins the Kaval number (the invite above).",
            )}
          </Text>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/**
 * From the stranger test: a first-time user didn't know what she could send,
 * or how to attach the PDF Airtel sends. Three ways, each with the exact taps.
 */
function SendGuide({ lang, kaval }: { lang: Lang; kaval: string }) {
  const ways = [
    {
      icon: "📷",
      title: L(lang, "பில்லின் புகைப்படம்", "A photo of the bill"),
      how: L(lang, "சாட்டில் 📷 கேமராவைத் தட்டி, பில்லைப் படம் எடுத்து அனுப்புங்கள்.", "In the chat, tap 📷 Camera, take a photo of the bill and send it."),
    },
    {
      icon: "📄",
      title: L(lang, "PDF பில் (Airtel, Jio, வங்கி)", "A PDF bill (Airtel, Jio, bank)"),
      how: L(lang, "சாட்டில் + தட்டி → Document → PDF-ஐத் தேர்ந்தெடுத்து அனுப்புங்கள்.", "In the chat, tap + → Document → pick the PDF and send it."),
    },
    {
      icon: "🎙",
      title: L(lang, "குரல் பதிவு", "A voice note"),
      how: L(lang, "மைக்கை அழுத்திப் பிடித்துச் சொல்லுங்கள்: \"ஏர்டெல் பில் 499, 5ஆம் தேதி\". கேள்வியும் கேட்கலாம்.", "Hold the mic and say: \"Airtel bill 499, due on the 5th\". You can ask a question too."),
    },
  ];
  return (
    <Card style={{ gap: 14 }}>
      <Eyebrow>{L(lang, "காவலுக்கு பில் அனுப்புவது எப்படி", "How to send a bill to Kaval")}</Eyebrow>
      {ways.map((w, i) => (
        <View key={w.icon} style={{ flexDirection: "row", gap: 14, alignItems: "flex-start" }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 22 }}>{w.icon}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={T.label}>
              {i + 1}. {w.title}
            </Text>
            <Text style={T.small}>{w.how}</Text>
          </View>
        </View>
      ))}
      <Text style={[T.small, { color: C.faint }]}>
        {L(lang, "காவல் படித்து, இந்த ஆப்பில் தானாகச் சேர்க்கும். ஒரு முறை செலவுகள் (உணவகம், கடை) தனியாகச் சேமிக்கப்படும்.", "Kaval reads it and adds it to this app by itself. One-off spends (restaurant, shop) are kept separately.")}
      </Text>
      <Button kind="primary" icon="message.fill" label={L(lang, "காவல் சாட்டைத் திற", "Open the Kaval chat")} onPress={() => Linking.openURL(`https://wa.me/${kaval}`)} style={{ minHeight: 50 }} />
    </Card>
  );
}
