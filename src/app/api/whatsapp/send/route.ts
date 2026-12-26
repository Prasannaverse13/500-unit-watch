import { errorResponse } from "@/lib/sarvam";
import { publicBase, sign } from "@/lib/twilio";
import { WhatsAppConfigError, sendWhatsApp } from "@/lib/whatsapp";

// Send the Kaval alert to a WhatsApp number: the text first, then (when the
// server has a public https address Twilio can reach) a Bulbul voice note.
export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const { to, text, voice } = (await req.json()) as { to?: string; text?: string; voice?: { text: string; lang: "ta-IN" | "en-IN" } };
    const num = String(to ?? "").replace(/[^\d+]/g, "");
    if (!/^\+\d{10,15}$/.test(num)) return Response.json({ error: "Give the full WhatsApp number, like +919876543210." }, { status: 400 });
    if (!text?.trim()) return Response.json({ error: "Nothing to send." }, { status: 400 });

    const sid = await sendWhatsApp(num, { body: text });

    // WhatsApp ignores captions on audio, so the voice note goes as its own message.
    let sentVoice = false;
    const base = publicBase(req);
    if (voice?.text && base) {
      const lang = voice.lang === "en-IN" ? "en-IN" : "ta-IN";
      const t = voice.text.slice(0, 1500);
      const url = `${base}/api/voice?l=${lang}&t=${encodeURIComponent(t)}&s=${sign(`${lang}|${t}`)}`;
      await sendWhatsApp(num, { mediaUrl: url });
      sentVoice = true;
    }
    return Response.json({ sid, voice: sentVoice });
  } catch (e) {
    if (e instanceof WhatsAppConfigError) return Response.json({ error: e.message, code: "no_whatsapp" }, { status: 503 });
    return errorResponse(e);
  }
}
