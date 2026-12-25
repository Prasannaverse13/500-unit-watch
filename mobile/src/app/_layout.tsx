import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo } from "react";

import { scheduleReminders } from "@/lib/reminders";
import { useHome } from "@/lib/store";
import { findTraps } from "@/lib/traps";
import { C } from "@/ui/theme";

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: C.bg, card: C.bg, text: C.text, border: C.line, primary: C.text },
};

export default function RootLayout() {
  const home = useHome();
  const traps = useMemo(() => findTraps(home), [home]);
  const key = traps.map((t) => `${t.id}:${t.days}`).join("|") + home.lang;

  // Keep phone reminders in step with the bills. Runs only when the trap list changes.
  useEffect(() => {
    if (traps.length) scheduleReminders(traps, home.lang).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      <Stack screenOptions={{ contentStyle: { backgroundColor: C.bg }, headerTintColor: C.text, headerShadowVisible: false, headerBackButtonDisplayMode: "minimal" }}>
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
      </Stack>
    </ThemeProvider>
  );
}
