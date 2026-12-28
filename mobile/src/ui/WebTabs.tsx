import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from "expo-router/ui";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { C } from "@/ui/theme";

/** Web only: a bottom tab bar like the iPhone one (the web NativeTabs is a top menu). */
export type WebTab = { name: string; href: "/" | "/bills" | "/alerts" | "/insights" | "/settings"; label: string; icon: keyof typeof ICONS; badge?: number };

const ICONS = {
  home: <path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z" />,
  bills: <path d="M7 3h10a1 1 0 011 1v17l-3-2-3 2-3-2-3 2V4a1 1 0 011-1zM9 8h6M9 12h6" />,
  alerts: <path d="M6 17v-6a6 6 0 1112 0v6l2 2H4l2-2zM10 21h4" />,
  insights: <path d="M5 20v-8M12 20V5M19 20v-11" />,
  me: <path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />,
};

function TabButton({ tab, isFocused, onPress, onLongPress }: TabTriggerSlotProps & { tab: WebTab }) {
  const color = isFocused ? C.text : C.faint;
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="tab" accessibilityState={{ selected: isFocused }} style={{ flex: 1, alignItems: "center", paddingTop: 8, paddingBottom: 6, gap: 3 }}>
      <View>
        <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
          {ICONS[tab.icon]}
        </svg>
        {tab.badge ? (
          <View style={{ position: "absolute", top: -4, right: -10, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: C.late, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 }}>
            <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>{tab.badge}</Text>
          </View>
        ) : null}
      </View>
      <Text numberOfLines={1} style={{ color, fontSize: 11, fontWeight: isFocused ? "600" : "500" }}>{tab.label}</Text>
    </Pressable>
  );
}

export function WebTabs({ tabs }: { tabs: WebTab[] }) {
  const insets = useSafeAreaInsets();
  return (
    <Tabs style={{ flex: 1, backgroundColor: C.bg }}>
      <TabSlot style={{ flex: 1 }} />
      <TabList style={{ flexDirection: "row", backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.line, paddingBottom: insets.bottom }}>
        {tabs.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
            <TabButton tab={tab} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}
