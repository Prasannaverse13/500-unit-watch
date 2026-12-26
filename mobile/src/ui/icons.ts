import type { SymbolViewProps } from "expo-symbols";

/**
 * SF Symbols on iPhone, Material Symbols on Android and web. expo-symbols only
 * draws a plain SF name on iOS, so every icon goes through sym() to get its
 * Material twin and the web build (used by judges) shows icons too.
 */
const MATERIAL: Record<string, string> = {
  "arrow.counterclockwise": "restart_alt",
  "arrow.down.circle": "download",
  "arrow.up": "arrow_upward",
  "bell.badge.fill": "notifications_active",
  "bell.fill": "notifications",
  "bolt.fill": "bolt",
  "bubble.left.and.text.bubble.right.fill": "forum",
  calendar: "calendar_month",
  "camera.fill": "photo_camera",
  checkmark: "check",
  "checkmark.circle.fill": "check_circle",
  "checkmark.seal.fill": "verified",
  "chevron.left": "chevron_left",
  "chevron.right": "chevron_right",
  circle: "radio_button_unchecked",
  clock: "schedule",
  "figure.2.and.child.holdinghands": "family_restroom",
  "hand.thumbsup.fill": "thumb_up",
  "house.fill": "home",
  "info.circle.fill": "info",
  keyboard: "keyboard",
  link: "link",
  "lock.shield.fill": "shield_lock",
  "message.fill": "chat",
  "mic.fill": "mic",
  "paperplane.fill": "send",
  pencil: "edit",
  "person.2.fill": "group",
  "person.badge.plus": "person_add",
  "person.fill": "person",
  "photo.on.rectangle": "photo_library",
  plus: "add",
  sparkles: "auto_awesome",
  "speaker.wave.2.fill": "volume_up",
  "stop.fill": "stop",
  "xmark.circle": "cancel",
};

export const sym = (name: string): SymbolViewProps["name"] =>
  ({ ios: name, android: MATERIAL[name] ?? "circle", web: MATERIAL[name] ?? "circle" }) as unknown as SymbolViewProps["name"];
