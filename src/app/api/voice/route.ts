import { bcp, toLang, voiceFor } from "@/lib/lang";
import { errorResponse, sarvam } from "@/lib/sarvam";
import { verify } from "@/lib/twilio";
import type { SarvamAI } from "sarvamai";

// A Bulbul voice note as a plain mp3 URL, for Twilio to attach to a WhatsApp
// message. Only signed links work (see sign() in lib/twilio).
export const maxDuration = 30;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const text = url.searchParams.get("t") ?? "";
  const l = url.searchParams.get("l") ?? "";
  const lang = toLang(l, "ta");
  if (!text || !verify(`${l}|${text}`, url.searchParams.get("s") ?? "")) return new Response("Forbidden", { status: 403 });
  try {
    const res = await sarvam().textToSpeech.convert({
      text: text.slice(0, 1500),
      language_code: bcp(lang) as SarvamAI.TextToSpeechLanguage,
      model: "bulbul:v4-flash",
      speaker: voiceFor(lang) as SarvamAI.TextToSpeechSpeaker,
      pace: 0.9,
      enable_preprocessing: true,
      output_audio_codec: "mp3",
    });
    const mp3 = Buffer.concat(res.audios.map((a) => Buffer.from(a, "base64")));
    return new Response(mp3, { headers: { "content-type": "audio/mpeg", "content-length": String(mp3.length), "cache-control": "public, max-age=86400" } });
  } catch (e) {
    return errorResponse(e);
  }
}
