import * as Haptics from "expo-haptics";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import type { ReactNode } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActivityIndicator, Platform, Pressable, Text, View, type PressableProps, type StyleProp, type TextStyle, type ViewStyle } from "react-native";

import type { Category } from "@/lib/types";

import { C, R, T } from "./theme";

export const tap = () => Haptics.selectionAsync().catch(() => {});

const TAMIL = /[\u0B80-\u0BFF]/;
const hasTamil = (n: ReactNode): boolean => (typeof n === "string" ? TAMIL.test(n) : Array.isArray(n) ? n.some(hasTamil) : false);

/** Mono uppercase label. Tamil script breaks apart with letter-spacing, so Tamil uses the system font. */
export function Eyebrow({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const ta = hasTamil(children);
  return <Text style={[T.eyebrow, ta && { fontFamily: undefined, letterSpacing: 0, fontSize: 13 }, style]}>{children}</Text>;
}

/** Top padding: safe area, plus room for the tab bar that web draws at the top. */
export function useTopPad(extra = 12) {
  const insets = useSafeAreaInsets();
  return insets.top + extra + (Platform.OS === "web" ? 64 : 0);
}

export function Card({ children, style, onPress, alert }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; alert?: boolean }) {
  const base: ViewStyle = { backgroundColor: alert ? C.yellow : C.card, borderRadius: R.card, padding: 18 };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [base, style, pressed && { opacity: 0.82, transform: [{ scale: 0.99 }] }]}>
      {children}
    </Pressable>
  );
}

type BtnKind = "primary" | "secondary" | "ghost";

export function Button({
  label,
  onPress,
  kind = "secondary",
  icon,
  busy,
  disabled,
  style,
  ...rest
}: { label: string; onPress: () => void; kind?: BtnKind; icon?: SymbolViewProps["name"]; busy?: boolean; style?: StyleProp<ViewStyle> } & Omit<PressableProps, "style" | "onPress">) {
  const bg = kind === "primary" ? C.yellow : kind === "secondary" ? C.card2 : "transparent";
  const fg = kind === "primary" ? C.onYellow : C.text;
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={off}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        {
          minHeight: 54,
          borderRadius: R.button,
          backgroundColor: off && kind === "primary" ? C.card2 : bg,
          borderWidth: kind === "ghost" ? 1 : 0,
          borderColor: C.line,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          paddingHorizontal: 18,
        },
        pressed && { opacity: 0.8 },
        style,
      ]}
      {...rest}>
      {busy ? (
        <ActivityIndicator color={kind === "primary" ? C.muted : C.text} />
      ) : icon ? (
        <SymbolView name={icon} tintColor={off && kind === "primary" ? C.muted : fg} size={20} weight="semibold" fallback={null} />
      ) : null}
      <Text style={{ fontSize: 17, fontWeight: "600", color: off && kind === "primary" ? C.muted : fg }}>{label}</Text>
    </Pressable>
  );
}

export function Dot({ color, size = 9 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size, backgroundColor: color }} />;
}

/** Status colour from days left: late (red), soon (amber), fine (green). */
export const dayColor = (days: number) => (days < 0 ? C.late : days <= 3 ? C.soon : C.good);

const ICON: Record<Category, { ios: SymbolViewProps["name"]; web: string }> = {
  electricity: { ios: "bolt.fill", web: "bolt" },
  mobile: { ios: "iphone", web: "smartphone" },
  broadband: { ios: "wifi", web: "wifi" },
  dth: { ios: "tv.fill", web: "tv" },
  ott: { ios: "play.tv.fill", web: "live_tv" },
  music: { ios: "music.note", web: "music_note" },
  insurance: { ios: "shield.fill", web: "shield" },
  emi: { ios: "building.columns.fill", web: "account_balance" },
  credit_card: { ios: "creditcard.fill", web: "credit_card" },
  gas: { ios: "flame.fill", web: "local_fire_department" },
  water: { ios: "drop.fill", web: "water_drop" },
  rent: { ios: "house.fill", web: "home" },
  school: { ios: "book.fill", web: "school" },
  other: { ios: "doc.text.fill", web: "description" },
};

/** Letter + category symbol instead of brand logos. */
export function Avatar({ name, category, size = 46 }: { name: string; category: Category; size?: number }) {
  const icon = ICON[category] ?? ICON.other;
  return (
    <View style={{ width: size, height: size, borderRadius: size, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" }}>
      <SymbolView
        name={{ ios: icon.ios as never, android: icon.web as never, web: icon.web as never }}
        tintColor={C.text}
        size={size * 0.44}
        fallback={<Text style={{ color: C.text, fontSize: size * 0.42, fontWeight: "600" }}>{name.slice(0, 1).toUpperCase()}</Text>}
      />
    </View>
  );
}

export const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={{
        minHeight: 44,
        paddingHorizontal: 16,
        borderRadius: R.chip,
        justifyContent: "center",
        backgroundColor: on ? C.text : C.card2,
      }}>
      <Text style={{ fontSize: 16, fontWeight: "600", color: on ? C.bg : C.text }}>{label}</Text>
    </Pressable>
  );
}

export function SectionHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 26, marginBottom: 12 }}>
      <Text style={T.title}>{title}</Text>
      {right}
    </View>
  );
}

export const inputStyle = {
  backgroundColor: C.card2,
  borderRadius: R.inner,
  minHeight: 54,
  paddingHorizontal: 16,
  fontSize: 19,
  color: C.text,
} as const;
