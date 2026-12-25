import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CATALOG } from "@/lib/catalog";
import { addDays, today } from "@/lib/dates";
import { CATEGORY } from "@/lib/i18n";
import { getHome, newId, sampleHome, setHome } from "@/lib/store";
import type { Bill, Home, Lang } from "@/lib/types";
import { Button, Card, Chip, Dot, Eyebrow, L, Mark, inputStyle, rupees, tap } from "@/ui/kit";
import { C, R, S, T } from "@/ui/theme";
import { sym } from "@/ui/icons";

/**
 * First launch. Sequence adapted from Subo's onboarding (Refero flow 8574):
 * welcome → what it does → reminders → privacy → one setting → land on Home.
 * Added for our users: language first, the ₹243 cliff, "who is this for",
 * a bill picker so Home is never empty, the meter, and WhatsApp.
 */
const STEPS = ["welcome", "traps", "cliff", "privacy", "who", "bills", "meter", "reminders", "whatsapp", "done"] as const;
type Step = (typeof STEPS)[number];
const OPTIONAL: Step[] = ["bills", "meter", "reminders", "whatsapp"];

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const [lang, setLangState] = useState<Lang>(getHome().lang);
  // Web-only ?step=N jumps to a step, for screenshots of the flow.
  const [i, setI] = useState(() => (Platform.OS === "web" && typeof location !== "undefined" ? Math.min(STEPS.length - 1, Number(new URLSearchParams(location.search).get("step")) || 0) : 0));
  const step = STEPS[i];

  // Answers collected along the way, saved together at the end.
  const [name, setName] = useState("");
  const [mode, setMode] = useState<Home["profile"]["mode"]>("both");
  const [picked, setPicked] = useState<string[]>([]);
  const [meterStart, setMeterStart] = useState("");
  const [daysAgo, setDaysAgo] = useState(20);
  const [hour, setHour] = useState(9);
  const [remindersOn, setRemindersOn] = useState(false);
  const [parentName, setParentName] = useState("");
  const [parentPhone, setParentPhone] = useState("");

  const next = () => setI((n) => Math.min(STEPS.length - 1, n + 1));
  const back = () => setI((n) => Math.max(0, n - 1));
  const chooseLang = (l: Lang) => {
    setLangState(l);
    setHome((h) => ({ ...h, lang: l }));
  };

  const finish = () => {
    const t = today();
    const bills: Bill[] = picked.map((key, idx) => {
      const c = CATALOG.find((x) => x.key === key)!;
      return {
        id: newId(),
        name: c.name,
        category: c.category,
        subscription: c.subscription,
        amount: c.amount,
        cycle: c.cycle,
        nextDue: addDays(t, 5 + ((idx * 6) % 25)),
        autoRenew: c.subscription,
        history: [],
        paid: false,
        source: "onboarding",
        needsReview: true,
      };
    });
    const phone = parentPhone.replace(/[^\d+]/g, "");
    setHome((h) => ({
      ...h,
      lang,
      onboarded: true,
      profile: { name: name.trim(), mode },
      bills: [...h.bills, ...bills],
      meter: meterStart ? { startDate: addDays(t, -daysAgo), startReading: Number(meterStart), readings: [] } : h.meter,
      prefs: { ...h.prefs, reminderHour: hour },
      members: /^\+\d{10,15}$/.test(phone)
        ? [...h.members, { id: newId(), name: parentName.trim() || L(lang, "அம்மா", "Amma"), whatsapp: phone, lang: "ta", relation: "parent" }]
        : h.members,
      whatsapp: /^\+\d{10,15}$/.test(phone) ? phone : h.whatsapp,
    }));
    router.replace("/");
  };

  const sample = () => {
    setHome(sampleHome(lang));
    router.replace("/");
  };

  const askReminders = async () => {
    try {
      const r = await Notifications.requestPermissionsAsync();
      setRemindersOn(r.granted);
    } catch {
      setRemindersOn(false);
    }
    next();
  };

  const progress = i / (STEPS.length - 1);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: S.page, flex: 1, paddingBottom: insets.bottom + 16 }}>
        {step !== "welcome" ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14, height: 44 }}>
            <Pressable onPress={back} accessibilityLabel={L(lang, "பின்", "Back")} hitSlop={12} style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}>
              <SymbolView name={sym("chevron.left")} tintColor={C.text} size={20} fallback={<Text style={{ color: C.text, fontSize: 24 }}>‹</Text>} />
            </Pressable>
            <View style={{ flex: 1, height: 4, borderRadius: 4, backgroundColor: C.card2, overflow: "hidden" }}>
              <View style={{ width: `${progress * 100}%`, height: 4, backgroundColor: C.text }} />
            </View>
            {OPTIONAL.includes(step) ? (
              <Pressable onPress={next} hitSlop={12}>
                <Text style={[T.small, { color: C.text }]}>{L(lang, "தவிர்", "Skip")}</Text>
              </Pressable>
            ) : (
              <View style={{ width: 32 }} />
            )}
          </View>
        ) : null}

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingTop: 20, paddingBottom: 20 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {step === "welcome" && (
            <View style={{ flex: 1, justifyContent: "space-between" }}>
              <View style={{ alignItems: "center", marginTop: 70, gap: 18 }}>
                <Mark size={84} />
                <Text style={{ fontSize: 44, fontWeight: "700", color: C.text }}>{L(lang, "காவல்", "Kaval")}</Text>
              </View>
              <View style={{ gap: 14 }}>
                <Text style={{ fontSize: 34, fontWeight: "700", color: C.text, lineHeight: 42 }}>{L(lang, "ஒவ்வொரு பில்லையும்\nகாக்கிறோம்.", "Every bill,\nguarded.")}</Text>
                <Text style={[T.body, { color: C.muted }]}>
                  {L(lang, "தாமதக் கட்டணம், மறந்த சந்தா, 500 யூனிட் மின் கட்டண உயர்வு. பணம் போகும் முன் தமிழில் சொல்கிறோம்.", "Late fees, forgotten subscriptions, the 500-unit electricity jump. We warn you in Tamil before the money goes.")}
                </Text>
                <Eyebrow style={{ marginTop: 10 }}>{L(lang, "மொழி", "Language")}</Eyebrow>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Choice label="தமிழ்" on={lang === "ta"} onPress={() => chooseLang("ta")} />
                  <Choice label="English" on={lang === "en"} onPress={() => chooseLang("en")} />
                </View>
              </View>
            </View>
          )}

          {step === "traps" && (
            <Slide
              title={L(lang, "பணம் போகும் இடங்களைப் பிடிக்கிறோம்", "We catch where money leaks")}
              body={L(lang, "உங்கள் பில்களை வைத்து, அடுத்த 30 நாளில் எங்கே பணம் வீணாகும் என்று காட்டுகிறோம்.", "From your bills, Kaval shows where money will be lost in the next 30 days.")}>
              <View style={{ gap: 10 }}>
                <MiniTrap dot={C.yellow} when={L(lang, "2 நாளில்", "in 2 days")} title={L(lang, "கிரெடிட் கார்டு கட்ட வேண்டும்", "Credit card is due")} money={L(lang, "₹750 தாமதக் கட்டணம் தவிர்", "Skip the ₹750 late fee")} />
                <MiniTrap dot={C.soon} when={L(lang, "3 நாளில்", "in 3 days")} title={L(lang, "Hotstar 74 நாளாகப் பயன்படுத்தவில்லை", "Hotstar unused for 74 days")} money={L(lang, "வருடத்துக்கு ₹1,499 மிச்சம்", "Keep ₹1,499 a year")} />
                <MiniTrap dot={C.good} when={L(lang, "9 நாளில்", "in 9 days")} title={L(lang, "இணையக் கட்டணம் ₹179 உயர்ந்தது", "Broadband went up ₹179")} money={L(lang, "குறைந்த திட்டம் கேளுங்கள்", "Ask for a cheaper plan")} />
              </View>
            </Slide>
          )}

          {step === "cliff" && (
            <Slide
              title={L(lang, "ஒரு யூனிட் = ₹243", "One unit = ₹243")}
              body={L(lang, "தமிழ்நாட்டில் 2 மாதத்தில் 500 யூனிட்டைத் தாண்டினால், முழு பில்லும் அதிக கட்டணத்துக்கு மாறும். மீட்டரைப் புகைப்படம் எடுத்தால் முன்கூட்டியே எச்சரிக்கிறோம்.", "In Tamil Nadu, cross 500 units in a 2-month cycle and the whole bill moves to the costlier rate. Photograph the meter and we warn you early.")}>
              <Card style={{ gap: 14 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                  <Text style={[T.body, { color: C.muted }]}>500 {L(lang, "யூனிட்", "units")}</Text>
                  <Text style={[T.title, { fontWeight: "400" }]}>{rupees(1805)}</Text>
                </View>
                <View style={{ height: 1, backgroundColor: C.line }} />
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                  <Text style={[T.body, { color: C.muted }]}>501 {L(lang, "யூனிட்", "units")}</Text>
                  <Text style={[T.title, { fontWeight: "400" }]}>₹2,048</Text>
                </View>
                <View style={{ backgroundColor: C.yellow, borderRadius: R.inner, padding: 14, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ fontSize: 17, fontWeight: "600", color: C.onYellow }}>{L(lang, "ஒரு யூனிட்டுக்கு", "For 1 unit")}</Text>
                  <Text style={{ fontSize: 28, fontWeight: "500", color: C.onYellow }}>+₹243</Text>
                </View>
              </Card>
            </Slide>
          )}

          {step === "privacy" && (
            <Slide
              icon="lock.shield.fill"
              title={L(lang, "உங்கள் பில்கள் உங்கள் போனிலேயே", "Your bills stay on your phone")}
              body={L(
                lang,
                "கணக்கு இல்லை, கடவுச்சொல் இல்லை. பில்கள் இந்த போனில் மட்டும் சேமிக்கப்படும். நீங்கள் அனுப்பும் புகைப்படம் அல்லது குரல் மட்டும் படிக்க Sarvam AI-க்குச் செல்லும்.",
                "No account, no password. Your bills are saved only on this phone. Only a photo or voice note you choose to send goes to Sarvam AI to be read.",
              )}
            />
          )}

          {step === "who" && (
            <Slide title={L(lang, "யாருக்காக?", "Who is this for?")} body={L(lang, "இதை வைத்து எச்சரிக்கைகளை யாருக்கு அனுப்புவது என்று முடிவு செய்கிறோம்.", "This decides who gets the alerts.")}>
              <TextInput value={name} onChangeText={setName} placeholder={L(lang, "உங்கள் பெயர்", "Your name")} placeholderTextColor={C.faint} style={inputStyle} autoComplete="name" />
              <View style={{ gap: 10, marginTop: 14 }}>
                <BigChoice icon="person.fill" title={L(lang, "எனக்கு", "For me")} sub={L(lang, "என் பில்களை நானே பார்க்கிறேன்", "I manage my own bills")} on={mode === "self"} onPress={() => setMode("self")} />
                <BigChoice icon="figure.2.and.child.holdinghands" title={L(lang, "அம்மா, அப்பாவுக்கு", "For my parents")} sub={L(lang, "அவர்களுக்கு வாட்ஸ்அப்பில் தமிழில் சொல்லுங்கள்", "Tell them in Tamil on WhatsApp")} on={mode === "parents"} onPress={() => setMode("parents")} />
                <BigChoice icon="house.fill" title={L(lang, "முழு குடும்பத்துக்கு", "For the whole family")} sub={L(lang, "எனக்கும் அவர்களுக்கும்", "Me and them")} on={mode === "both"} onPress={() => setMode("both")} />
              </View>
            </Slide>
          )}

          {step === "bills" && (
            <Slide title={L(lang, "எந்த பில்கள் உள்ளன?", "Which bills do you have?")} body={L(lang, "தொட்டுத் தேர்ந்தெடுங்கள். தொகையைப் பிறகு சரிபார்க்கலாம், அல்லது பில்லைப் புகைப்படம் எடுக்கலாம்.", "Tap to pick. You can check the amounts later, or photograph the real bill.")}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {CATALOG.map((c) => (
                  <Chip key={c.key} label={c.name} on={picked.includes(c.key)} onPress={() => setPicked((p) => (p.includes(c.key) ? p.filter((k) => k !== c.key) : [...p, c.key]))} />
                ))}
              </View>
              {picked.length ? (
                <Text style={[T.small, { marginTop: 14 }]}>
                  {picked.length} {L(lang, "தேர்ந்தெடுக்கப்பட்டன", "picked")} · {[...new Set(picked.map((k) => CATEGORY[CATALOG.find((c) => c.key === k)!.category][lang]))].join(", ")}
                </Text>
              ) : null}
            </Slide>
          )}

          {step === "meter" && (
            <Slide icon="bolt.fill" title={L(lang, "மின் மீட்டர்", "Electricity meter")} body={L(lang, "கடைசி TNEB பில்லில் உள்ள மீட்டர் அளவு (Present reading). பிறகும் சேர்க்கலாம்.", "The meter reading on your last TNEB bill (Present reading). You can add it later too.")}>
              <TextInput value={meterStart} onChangeText={(v) => setMeterStart(v.replace(/[^\d]/g, ""))} keyboardType="number-pad" placeholder="18240" placeholderTextColor={C.faint} style={[inputStyle, { fontSize: 28, fontWeight: "300" }]} />
              <Eyebrow style={{ marginTop: 18 }}>{L(lang, "அது எத்தனை நாள் முன்பு?", "How many days ago?")}</Eyebrow>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 }}>
                <Button label="−" onPress={() => setDaysAgo((d) => Math.max(0, d - 1))} style={{ width: 64 }} />
                <Text style={[T.numeral, { flex: 1, textAlign: "center", fontSize: 40 }]}>{daysAgo}</Text>
                <Button label="+" onPress={() => setDaysAgo((d) => Math.min(60, d + 1))} style={{ width: 64 }} />
              </View>
            </Slide>
          )}

          {step === "reminders" && (
            <Slide icon="bell.badge.fill" title={L(lang, "சரியான நேரத்தில் நினைவூட்டல்", "Reminders at the right time")} body={L(lang, "பணம் போகும் முந்தைய நாள், நீங்கள் தேர்ந்தெடுக்கும் நேரத்தில் போனில் சொல்கிறோம்.", "The day before money would be lost, at the time you pick.")}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {[8, 9, 12, 18, 20].map((h) => (
                  <Chip key={h} label={fmtHour(h)} on={hour === h} onPress={() => setHour(h)} />
                ))}
              </View>
            </Slide>
          )}

          {step === "whatsapp" && (
            <Slide icon="message.fill" title={L(lang, "வாட்ஸ்அப்பில் தமிழில்", "In Tamil, on WhatsApp")} body={L(lang, "அம்மா அல்லது அப்பாவின் எண்ணைச் சேர்த்தால், எச்சரிக்கைகள் தமிழ் குரல் பதிவுடன் அவர்களுக்குப் போகும்.", "Add a parent's number and alerts reach them with a Tamil voice note.")}>
              <TextInput value={parentName} onChangeText={setParentName} placeholder={L(lang, "பெயர் (அம்மா)", "Name (Amma)")} placeholderTextColor={C.faint} style={inputStyle} />
              <TextInput value={parentPhone} onChangeText={setParentPhone} placeholder="+91 98765 43210" placeholderTextColor={C.faint} keyboardType="phone-pad" style={[inputStyle, { marginTop: 10 }]} />
              <Text style={[T.small, { marginTop: 10 }]}>{L(lang, "அவர்கள் ஒருமுறை join குறியீட்டை Kaval எண்ணுக்கு அனுப்ப வேண்டும் (அமைப்பில் விவரம்).", "They send the join code to the Kaval number once (details in Settings).")}</Text>
            </Slide>
          )}

          {step === "done" && (
            <Slide icon="checkmark.seal.fill" title={L(lang, `தயார்${name ? `, ${name}` : ""}!`, `You're all set${name ? `, ${name}` : ""}!`)} body={L(lang, "இனி காவல் உங்கள் பில்களைக் கவனிக்கும்.", "Kaval is now watching your bills.")}>
              <Card style={{ gap: 12 }}>
                <Summary ok={picked.length > 0} text={L(lang, `${picked.length} பில்கள்`, `${picked.length} bills added`)} />
                <Summary ok={!!meterStart} text={L(lang, "மின் மீட்டர்", "Electricity meter")} />
                <Summary ok={remindersOn} text={L(lang, `நினைவூட்டல் ${fmtHour(hour)}`, `Reminders at ${fmtHour(hour)}`)} />
                <Summary ok={/^\+\d{10,15}$/.test(parentPhone.replace(/[^\d+]/g, ""))} text={L(lang, "வாட்ஸ்அப்", "WhatsApp")} />
              </Card>
            </Slide>
          )}
        </ScrollView>

        {step === "welcome" ? (
          <View style={{ gap: 10 }}>
            <Button kind="primary" label={L(lang, "தொடங்குவோம்", "Get started")} onPress={next} />
            <Button kind="ghost" label={L(lang, "மாதிரி வீட்டுடன் பார்க்க", "Try a sample home")} onPress={sample} />
          </View>
        ) : step === "reminders" ? (
          <Button kind="primary" icon="bell.fill" label={L(lang, "நினைவூட்டல்களை இயக்கு", "Turn on reminders")} onPress={askReminders} />
        ) : step === "done" ? (
          <Button kind="primary" label={L(lang, "போகலாம்!", "Let's go!")} onPress={finish} />
        ) : (
          <Button kind="primary" label={L(lang, "தொடரவும்", "Continue")} onPress={next} />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const fmtHour = (h: number) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? "AM" : "PM"}`;

function Slide({ icon, title, body, children }: { icon?: string; title: string; body: string; children?: ReactNode }) {
  return (
    <View style={{ gap: 14 }}>
      {icon ? (
        <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: C.card, alignItems: "center", justifyContent: "center", marginBottom: 6 }}>
          <SymbolView name={sym(icon)} tintColor={C.text} size={30} fallback={null} />
        </View>
      ) : null}
      <Text style={{ fontSize: 32, fontWeight: "700", color: C.text, lineHeight: 40 }}>{title}</Text>
      <Text style={[T.body, { color: C.muted, marginBottom: 10 }]}>{body}</Text>
      {children}
    </View>
  );
}

function Choice({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={{ flex: 1, minHeight: 60, borderRadius: R.button, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.text : C.card, borderWidth: 1, borderColor: on ? C.text : C.line }}>
      <Text style={{ fontSize: 20, fontWeight: "600", color: on ? C.bg : C.text }}>{label}</Text>
    </Pressable>
  );
}

function BigChoice({ icon, title, sub, on, onPress }: { icon: string; title: string; sub: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1.5, borderColor: on ? C.text : "transparent" }}>
      <View style={{ width: 44, height: 44, borderRadius: 44, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" }}>
        <SymbolView name={sym(icon)} tintColor={C.text} size={20} fallback={null} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={T.label}>{title}</Text>
        <Text style={T.small}>{sub}</Text>
      </View>
      <View style={{ width: 24, height: 24, borderRadius: 24, borderWidth: 2, borderColor: on ? C.text : C.faint, alignItems: "center", justifyContent: "center" }}>
        {on ? <View style={{ width: 12, height: 12, borderRadius: 12, backgroundColor: C.text }} /> : null}
      </View>
    </Pressable>
  );
}

function MiniTrap({ dot, when, title, money }: { dot: string; when: string; title: string; money: string }) {
  return (
    <Card style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Dot color={dot} />
        <Text style={[T.small, { color: C.text }]}>{when}</Text>
      </View>
      <Text style={T.label}>{title}</Text>
      <Text style={{ fontSize: 17, color: C.yellow, fontWeight: "500" }}>{money}</Text>
    </Card>
  );
}

function Summary({ ok, text }: { ok: boolean; text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <SymbolView name={sym(ok ? "checkmark.circle.fill" : "circle")} tintColor={ok ? C.good : C.faint} size={22} fallback={<Text style={{ color: ok ? C.good : C.faint, fontSize: 18 }}>{ok ? "✓" : "○"}</Text>} />
      <Text style={[T.body, { color: ok ? C.text : C.muted }]}>{text}</Text>
    </View>
  );
}
