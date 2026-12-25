import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo } from "react";
import { Platform } from "react-native";

import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import { digestSpeech, digestText } from "@/lib/digest";
import { scheduleReminders } from "@/lib/reminders";
import { sampleHome, setHome, useHome } from "@/lib/store";
import { activeTraps } from "@/lib/traps";
import { C } from "@/ui/theme";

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

  // Auto WhatsApp (opt-in in Reminders): when an urgent trap appears that the
  // family hasn't been told about, send it once to every family member.
  useEffect(() => {
    if (!home.onboarded || !home.prefs.autoWhatsapp || !home.members.length) return;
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
