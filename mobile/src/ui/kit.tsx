import * as Haptics from "expo-haptics";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import type { ReactNode } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActivityIndicator, Platform, Pressable, Text, View, type PressableProps, type StyleProp, type TextStyle, type ViewStyle } from "react-native";

import type { Category , Lang } from "@/lib/types";

import { C, R, T } from "./theme";
import { sym } from "./icons";
import { LANGS } from "@/lib/langs";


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
        <SymbolView name={sym(icon as string)} tintColor={off && kind === "primary" ? C.muted : fg} size={20} weight="semibold" fallback={null} />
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

/** Pick the Tamil or English string. */
export { L } from "@/lib/tr";

/**
 * The Kaval mark: a 4×4 slice of the 500 grid with the last dot "over the line" in yellow.
 * Code-native, no image asset, so it stays sharp at any size.
 */
export function Mark({ size = 56 }: { size?: number }) {
  const dot = Math.floor(size / 6);
  const gap = Math.floor((size - dot * 4) / 3);
  // Width from whole pixels so four dots always fit on a row (no wrapping at small sizes).
  return (
    <View style={{ width: dot * 4 + gap * 3, height: dot * 4 + gap * 3, flexDirection: "row", flexWrap: "wrap", gap }}>
      {Array.from({ length: 16 }, (_, i) => (
        <View
          key={i}
          style={{
            width: dot,
            height: dot,
            borderRadius: dot,
            backgroundColor: i === 15 ? C.yellow : i < 11 ? C.text : "transparent",
            borderWidth: i >= 11 && i < 15 ? 1.5 : 0,
            borderColor: C.text,
          }}
        />
      ))}
    </View>
  );
}

/** iOS-style segmented control. */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: "row", backgroundColor: C.card, borderRadius: R.chip, padding: 4 }}>
      {options.map((o) => (
        <Pressable
          key={o.value}
          onPress={() => {
            tap();
            onChange(o.value);
          }}
          style={{ flex: 1, minHeight: 44, borderRadius: R.chip, alignItems: "center", justifyContent: "center", backgroundColor: value === o.value ? C.card2 : "transparent" }}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontSize: 16, fontWeight: "600", color: value === o.value ? C.text : C.muted, paddingHorizontal: 6 }}>
            {o.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Settings-style row: icon, title + subtitle, value or chevron. */
export function Row({ icon, title, subtitle, value, onPress, danger }: { icon?: SymbolViewProps["name"]; title: string; subtitle?: string; value?: string; onPress?: () => void; danger?: boolean }) {
  const body = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 60, paddingVertical: 10 }}>
      {icon ? (
        <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" }}>
          <SymbolView name={sym(icon as string)} tintColor={danger ? C.late : C.text} size={18} fallback={null} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={[T.label, danger && { color: C.late }]}>{title}</Text>
        {subtitle ? <Text style={T.small}>{subtitle}</Text> : null}
      </View>
      {value ? <Text style={[T.small, { color: C.text }]}>{value}</Text> : null}
      {onPress ? <SymbolView name={sym("chevron.right")} tintColor={C.faint} size={14} fallback={<Text style={{ color: C.faint, fontSize: 18 }}>›</Text>} /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => pressed && { opacity: 0.7 }}>
      {body}
    </Pressable>
  );
}

/** Round icon button for screen headers. */
export function IconButton({ icon, label, onPress, badge }: { icon: SymbolViewProps["name"]; label: string; onPress: () => void; badge?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 46, backgroundColor: C.card, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
      <SymbolView name={sym(icon as string)} tintColor={C.text} size={20} fallback={<Text style={{ color: C.text, fontSize: 13, fontWeight: "700" }}>{label.slice(0, 2)}</Text>} />
      {badge ? <View style={{ position: "absolute", top: 9, right: 10, width: 9, height: 9, borderRadius: 9, backgroundColor: C.yellow }} /> : null}
    </Pressable>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: C.line, marginLeft: 52 }} />;
}

/** Space for the floating iOS tab bar at the bottom of tab screens. */
export const TAB_BAR_SPACE = 120;

/** A dark band behind the status bar, so scrolled content never runs under the clock and Dynamic Island. */
export function StatusFade() {
  const insets = useSafeAreaInsets();
  return <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: insets.top + 6, backgroundColor: "rgba(0,0,0,0.92)" }} />;
}

/** All 11 languages, each in its own script. */
export function LangPicker({ value, onChange }: { value: Lang; onChange: (l: Lang) => void }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {LANGS.map((l) => (
        <Chip key={l.code} label={l.native} on={value === l.code} onPress={() => onChange(l.code)} />
      ))}
    </View>
  );
}
