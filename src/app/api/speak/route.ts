import type { SarvamAI } from "sarvamai";
import { bcp, toLang, voiceFor } from "@/lib/lang";
import { errorResponse, sarvam } from "@/lib/sarvam";

// Bulbul: speak the alert aloud in any of the 11 languages. Returns base64 audio the page can play.
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { text: string; lang?: string };
    const text = body.text;
    const lang = toLang(body.lang, "ta");
    if (!text?.trim()) return Response.json({ error: "Nothing to say." }, { status: 400 });

    const res = await sarvam().textToSpeech.convert({
      model: "bulbul:v4-flash",
      text: text.slice(0, 2500),
      language_code: bcp(lang) as SarvamAI.TextToSpeechLanguage,
      // Persona IDs from the Bulbul v4 voice catalog; the SDK enum lags the API.
      speaker: voiceFor(lang) as SarvamAI.TextToSpeechSpeaker,
      pace: 0.9, // a little slower for elderly listeners
      enable_preprocessing: true,
      output_audio_codec: "mp3",
    });
    // Long text comes back in several chunks: decode each, then re-encode once
    // (joining base64 strings directly breaks at the padding).
    const audio = Buffer.concat(res.audios.map((a) => Buffer.from(a, "base64"))).toString("base64");
    return Response.json({ audio, mime: "audio/mpeg" });
  } catch (e) {
    return errorResponse(e);
  }
}
