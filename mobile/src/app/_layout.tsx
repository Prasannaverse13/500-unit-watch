import { L } from "@/lib/tr";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo } from "react";
import { Alert, AppState, Platform } from "react-native";

import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import { digestSpeech, digestText } from "@/lib/digest";
import { scheduleReminders } from "@/lib/reminders";
import { getHome, sampleHome, setHome, useHome } from "@/lib/store";
import { syncNow } from "@/lib/sync";
import { activeTraps } from "@/lib/traps";
import { C } from "@/ui/theme";

const getHomeLang = () => getHome().lang;

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: C.bg, card: C.bg, text: C.text, border: C.line, primary: C.text },
};

// Web demo link: /?sample loads the sample household (for judges and screenshots), &lang=en for English.
if (Platform.OS === "web" && typeof location !== "undefined") {
  const q = new URLSearchParams(location.search);
  if (q.has("sample")) setHome(sampleHome(q.get("lang") === "en" ? "en" : "ta"));
}

export default function RootLayout() {
  const home = useHome();
  const traps = useMemo(() => activeTraps(home), [home]);
  const key = traps.map((t) => `${t.id}:${t.days}`).join("|") + home.lang + JSON.stringify(home.prefs);

  // Keep phone reminders in step with the bills. Runs only when the trap list changes.
  useEffect(() => {
    if (home.onboarded && traps.length) scheduleReminders(traps, home.lang, home.prefs).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Connected to WhatsApp: sync a moment after any change, and whenever the app
  // comes back to the front, so bill photos sent on WhatsApp show up here.
  const connected = !!home.sync;
  useEffect(() => {
    if (!connected) return;
    const run = () =>
      syncNow()
        .then((n) => {
          if (n > 0) {
            const l = getHomeLang();
            Alert.alert(L(l, "வாட்ஸ்அப்பிலிருந்து", "From WhatsApp"), n > 1 ? L(l, `${n} புதிய பில்கள் சேர்க்கப்பட்டன.`, `${n} new bills added from WhatsApp.`) : L(l, "1 புதிய பில் சேர்க்கப்பட்டது.", "1 new bill added from WhatsApp."));
          }
        })
        .catch(() => {});
    const t = setTimeout(run, 1500);
    const sub = AppState.addEventListener("change", (s) => s === "active" && run());
    return () => {
      clearTimeout(t);
      sub.remove();
    };
  }, [connected, home.bills, home.meter, home.members, home.prefs, home.trapState, home.lang]);

  // Auto WhatsApp from the phone (opt-in in Reminders), only when not connected:
  // once connected, the server sends alerts, even with the app closed.
  useEffect(() => {
    if (connected || !home.onboarded || !home.prefs.autoWhatsapp || !home.members.length) return;
    const fresh = traps.filter((x) => x.severity === "high" && !home.notified[x.id]);
    if (!fresh.length) return;
    const stamp = today();
    setHome((h) => ({ ...h, notified: { ...h.notified, ...Object.fromEntries(fresh.map((x) => [x.id, stamp])) } }));
    for (const m of home.members) {
      api.whatsapp(m.whatsapp, digestText(fresh, m.lang), { text: digestSpeech(fresh, m.lang), lang: m.lang }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, home.members.length]);

  return (
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: C.bg },
          headerTintColor: C.text,
          headerShadowVisible: false,
          headerBackButtonDisplayMode: "minimal",
          // Transparent headers get the iOS dark blur, so scrolled content never sits bare under the back button.
          headerBlurEffect: "systemChromeMaterialDark",
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="add"
          options={{
            presentation: "formSheet",
            sheetAllowedDetents: [0.62, 1],
            sheetGrabberVisible: true,
            sheetCornerRadius: 28,
            headerShown: false,
            contentStyle: { backgroundColor: C.card },
          }}
        />
        <Stack.Screen name="bill/[id]" options={{ title: "", headerTransparent: true }} />
        <Stack.Screen name="meter" options={{ title: "", headerTransparent: true }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false, animation: "fade" }} />
        <Stack.Screen name="calendar" options={{ title: "", headerTransparent: true }} />
        <Stack.Screen name="ask" options={{ title: "", headerTransparent: true }} />
        <Stack.Screen name="cancel/[id]" options={{ title: "", headerTransparent: true }} />
        <Stack.Screen name="family" options={{ title: "", headerTransparent: true }} />
        <Stack.Screen name="reminders" options={{ title: "", headerTransparent: true }} />
        <Stack.Screen name="about" options={{ title: "", headerTransparent: true }} />
      </Stack>
    </ThemeProvider>
  );
}
