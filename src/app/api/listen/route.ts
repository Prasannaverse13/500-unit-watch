import { answerQuestion } from "@/lib/answer";
import type { Cycle } from "@/lib/forecast";
import { bcp, toLang } from "@/lib/lang";
import { errorResponse } from "@/lib/sarvam";
import { billFromSpeech, transcribe } from "@/lib/voiceNote";

// Saaras: voice in. Three jobs:
//  - "reading":  an elder reads the meter aloud → a number
//  - "bill":     "நெட்ஃபிளிக்ஸ் மாதம் 649, 5ஆம் தேதி" → a bill (105B pulls out the fields)
//  - "question": ask anything about the bills in any of 11 languages → an answer (105B)
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const audio = form.get("audio");
    const kind = String(form.get("kind") ?? "reading");
    const prefer = toLang(form.get("lang"), "ta");
    if (!(audio instanceof File)) return Response.json({ error: "No audio received." }, { status: 400 });

    // Phones send m4a (iOS) or webm (browsers). Questions: let Saaras detect
    // the language. Readings and bills: the app language.
    const { transcript, heard } = await transcribe(Buffer.from(await audio.arrayBuffer()), audio.name || "voice.m4a", audio.type || "audio/mp4", kind === "question" ? null : prefer);

    if (kind === "reading") {
      const digits = transcript.replace(/[,\s]/g, "").match(/\d+(\.\d+)?/);
      return Response.json({ transcript, reading: digits ? Number(digits[0]) : null });
    }

    if (kind === "bill") return Response.json({ transcript, bill: await billFromSpeech(transcript) });

    const cycle = JSON.parse(String(form.get("cycle") ?? "null")) as Cycle | null;
    const bills = JSON.parse(String(form.get("bills") ?? "[]")) as unknown[];
    // Answer in the language they spoke, if Kaval speaks it; otherwise the app language.
    const answerLang = heard ?? prefer;
    if (!transcript.trim()) return Response.json({ transcript, lang: bcp(answerLang), answer: "" });
    const answer = await answerQuestion(transcript, { cycle, bills, lang: answerLang });
    return Response.json({ transcript, lang: bcp(answerLang), answer });
  } catch (e) {
    return errorResponse(e);
  }
}
