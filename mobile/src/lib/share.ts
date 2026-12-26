import { Alert, Linking } from "react-native";

/**
 * Open WhatsApp with the message already typed, addressed to `to` when given.
 * Needs no server or WhatsApp provider: the person just taps send. wa.me is a
 * universal link, so it opens the WhatsApp app on iPhone (or the web page if
 * WhatsApp isn't installed) without any Info.plist query scheme.
 */
export async function openWhatsApp(text: string, to?: string) {
  const digits = (to ?? "").replace(/\D/g, "");
  const url = `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert("", "WhatsApp couldn't be opened.");
  }
}
