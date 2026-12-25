import { Platform } from "react-native";

/**
 * Reference lock (Refero research, 2026-12-25)
 * - Primary: our own ON.energy-derived system from the web app: black canvas,
 *   one electric yellow kept ONLY for "money at risk" and the primary action,
 *   light-weight large numerals, mono uppercase eyebrows.
 * - Layout from Subo (iOS, "Bills, renewals & reminders"): Overview title,
 *   two summary cards, full-width Add button, horizontal "Up next" cards with a
 *   status dot + relative time, rows of icon / name + date / price + cycle,
 *   lists grouped by category with a per-group total.
 * - Borrowed from Copilot: a labelled threshold tag on the projection line.
 * - Adapted for elderly readers: body 17-18pt, 52pt tap targets, Tamil first.
 * - Rejected: brand logos (letter/symbol avatars instead), pastel gradients,
 *   yellow anywhere decorative.
 */
export const C = {
  bg: "#000000",
  card: "#151515",
  card2: "#212121",
  line: "#2C2C2C",
  text: "#F2F2F2",
  muted: "#9C9C9C",
  faint: "#5F5F5F",
  /** money at risk + the primary action. Nothing else. */
  yellow: "#FFF313",
  onYellow: "#000000",
  good: "#30D158",
  late: "#FF6B5B",
  soon: "#FFB340",
} as const;

export const R = { card: 22, button: 16, chip: 999, inner: 14 } as const;
export const S = { page: 18, gap: 12 } as const;

export const mono = Platform.select({ ios: "Menlo", android: "monospace", default: "ui-monospace, Menlo, monospace" });

export const T = {
  largeTitle: { fontSize: 34, fontWeight: "700" as const, color: C.text, letterSpacing: 0.2 },
  title: { fontSize: 22, fontWeight: "600" as const, color: C.text },
  body: { fontSize: 18, fontWeight: "400" as const, color: C.text, lineHeight: 25 },
  label: { fontSize: 17, fontWeight: "600" as const, color: C.text },
  small: { fontSize: 15, fontWeight: "400" as const, color: C.muted, lineHeight: 20 },
  eyebrow: { fontFamily: mono, fontSize: 12, letterSpacing: 1.4, textTransform: "uppercase" as const, color: C.muted },
  numeral: { fontSize: 52, fontWeight: "300" as const, color: C.text, letterSpacing: -1, fontVariant: ["tabular-nums" as const] },
};
