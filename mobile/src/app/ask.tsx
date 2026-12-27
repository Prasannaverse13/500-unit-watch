import { fromBcp, scriptLang } from "@/lib/langs";
import { pick } from "@/lib/tr";
import type { Lang , ChatMsg } from "@/lib/types";
import { useRef, useState, type ComponentRef } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SymbolView } from "expo-symbols";

import { api, say, stopSpeaking, useSpeaking } from "@/lib/api";
import { setHome, useHome } from "@/lib/store";

import { useVoice } from "@/lib/useVoice";
import { Chip, Eyebrow, L, Mark, tap } from "@/ui/kit";
import { C, R, S, T } from "@/ui/theme";
import { sym } from "@/ui/icons";

const stamp = () => Date.now();

/** "Ask Kaval": questions about any bill, typed or spoken, answered by Sarvam 105B and read out by Bulbul. */
export default function AskScreen() {
  const home = useHome();
  const { lang, chat } = home;
  const insets = useSafeAreaInsets();
  const voice = useVoice();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const suggestions = [
    { ta: "இந்த மாசம் கரண்ட் பில் எவ்வளவு?", en: "How much will the electricity bill be?" },
    { ta: "எந்த சந்தாவை நிறுத்தலாம்?", en: "Which subscription should I cancel?" },
    { ta: "அடுத்து எந்த பில் கட்ட வேண்டும்?", en: "What is due next?" },
    { ta: "AC எவ்வளவு நேரம் ஓட்டலாம்?", en: "How long can I run the AC?" },
  ].map((s) => pick(s, lang));

  // The timestamp is added inside the store update, outside render.
  const push = (m: Omit<ChatMsg, "ts">) => setHome((h) => ({ ...h, chat: [...h.chat, { ...m, ts: stamp() }].slice(-40) }));

  const reply = async (answer: string, answerLang: Lang, spoke: boolean) => {
    push({ role: "kaval", text: answer });
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    if (spoke) await say(answer, answerLang).catch(() => {});
  };

  const send = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    setText("");
    push({ role: "user", text: question });
    setBusy(true);
    try {
      const r = await api.ask(question, { cycle: home.meter, bills: home.bills, lang, history: chat.slice(-6) });
      await reply(r.answer, fromBcp(r.lang, lang), false);
    } catch (e) {
      Alert.alert("", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const mic = async () => {
    try {
      if (voice.phaseNow() === "starting") return;
      if (voice.phaseNow() === "idle") return await voice.start();
      const uri = await voice.stop();
      if (!uri) return Alert.alert("", L(lang, "மைக்கைத் தட்டி, பேசி, மீண்டும் தட்டுங்கள்.", "Tap the mic, speak, then tap it again."));
      setBusy(true);
      const r = await api.listen(uri, "question", { cycle: home.meter, bills: home.bills, lang });
      if (!r.transcript?.trim()) return Alert.alert("", L(lang, "எதுவும் கேட்கவில்லை. மைக்கைத் தட்டி, சத்தமாகப் பேசி, மீண்டும் தட்டுங்கள்.", "I didn't hear anything. Tap the mic, speak clearly, then tap it again."));
      push({ role: "user", text: r.transcript, voice: true });
      if (r.answer) await reply(r.answer, fromBcp(r.lang, lang), true);
    } catch (e) {
      const msg = (e as Error).message;
      Alert.alert("", msg === "mic_denied" ? L(lang, "மைக் அனுமதி தேவை. Settings → Expo Go → Microphone இயக்குங்கள்.", "Microphone permission is needed. Turn it on in Settings → Expo Go → Microphone.") : msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: C.bg }} keyboardVerticalOffset={0}>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: insets.top + 56, paddingHorizontal: S.page, paddingBottom: 20, gap: 12 }}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
        keyboardShouldPersistTaps="handled">
        {chat.length === 0 ? (
          <View style={{ alignItems: "center", gap: 14, marginTop: 30, marginBottom: 10 }}>
            <Mark size={52} />
            <Text style={[T.title, { textAlign: "center" }]}>{L(lang, "காவலிடம் கேளுங்கள்", "Ask Kaval")}</Text>
            <Text style={[T.small, { textAlign: "center" }]}>{L(lang, "தமிழிலோ ஆங்கிலத்திலோ, பேசியோ தட்டச்சு செய்தோ கேளுங்கள்.", "Speak or type, in any of 11 Indian languages.")}</Text>
          </View>
        ) : null}

        {chat.map((m, i) => (
          <Bubble key={i} m={m} lang={lang} />
        ))}
        {busy ? (
          <View style={{ alignSelf: "flex-start", backgroundColor: C.card, borderRadius: R.card, paddingHorizontal: 16, paddingVertical: 12 }}>
            <Text style={T.small}>{L(lang, "யோசிக்கிறது…", "Thinking…")}</Text>
          </View>
        ) : null}

        {chat.length < 2 ? (
          <View style={{ gap: 8, marginTop: 8 }}>
            <Eyebrow>{L(lang, "இப்படிக் கேட்கலாம்", "Try asking")}</Eyebrow>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {suggestions.map((s) => (
                <Chip key={s} label={s} on={false} onPress={() => send(s)} />
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: S.page, paddingTop: 10, paddingBottom: insets.bottom + 10, borderTopWidth: 1, borderColor: C.line, backgroundColor: C.bg }}>
        <Pressable
          accessibilityLabel={L(lang, "பேசுங்கள்", "Speak")}
          onPress={() => {
            tap();
            mic();
          }}
          style={{ width: 54, height: 54, borderRadius: 54, backgroundColor: voice.recording ? C.late : C.card2, alignItems: "center", justifyContent: "center" }}>
          <SymbolView name={sym(voice.recording ? "stop.fill" : "mic.fill")} tintColor={C.text} size={22} fallback={<Text style={{ color: C.text }}>{voice.recording ? "■" : "🎤"}</Text>} />
        </Pressable>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={voice.recording ? `${voice.seconds}s…` : L(lang, "கேள்வியைத் தட்டச்சு செய்யுங்கள்", "Type a question")}
          placeholderTextColor={C.faint}
          multiline
          style={{ flex: 1, minHeight: 54, maxHeight: 120, backgroundColor: C.card2, borderRadius: 27, paddingHorizontal: 18, paddingTop: 15, fontSize: 18, color: C.text }}
          onSubmitEditing={() => send(text)}
        />
        <Pressable
          accessibilityLabel={L(lang, "அனுப்பு", "Send")}
          disabled={!text.trim() || busy}
          onPress={() => {
            tap();
            send(text);
          }}
          style={{ width: 54, height: 54, borderRadius: 54, backgroundColor: text.trim() ? C.yellow : C.card2, alignItems: "center", justifyContent: "center" }}>
          <SymbolView name={sym("arrow.up")} tintColor={text.trim() ? C.onYellow : C.faint} size={22} weight="bold" fallback={<Text style={{ color: C.onYellow, fontWeight: "700" }}>↑</Text>} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({ m, lang }: { m: ChatMsg; lang: Lang }) {
  const mine = m.role === "user";
  const [speaking, setSpeaking] = useState(false);
  const voiceOn = useSpeaking();
  return (
    <View style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "86%", gap: 6 }}>
      <View style={{ backgroundColor: mine ? C.text : C.card, borderRadius: R.card, borderBottomRightRadius: mine ? 6 : R.card, borderBottomLeftRadius: mine ? R.card : 6, paddingHorizontal: 16, paddingVertical: 12 }}>
        <Text style={[T.body, { color: mine ? C.bg : C.text }]}>
          {m.voice ? "🎙 " : ""}
          {m.text}
        </Text>
      </View>
      {!mine ? (
        <Pressable
          onPress={async () => {
            tap();
            if (speaking && voiceOn) return stopSpeaking();
            setSpeaking(true);
            // Read it in the language it was written in (any of the 11), not just Tamil or English.
            await say(m.text, scriptLang(m.text) ?? (/[a-z]{3,}/i.test(m.text) ? "en" : lang)).catch(() => {});
            setSpeaking(false);
          }}
          style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 4 }}>
          <SymbolView name={sym(speaking ? "stop.fill" : "speaker.wave.2.fill")} tintColor={C.muted} size={14} fallback={null} />
          <Text style={T.small}>{speaking ? L(lang, "நிறுத்து", "Stop") : L(lang, "கேளுங்கள்", "Listen")}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
