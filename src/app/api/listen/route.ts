import { CATEGORIES, CYCLES, cleanBill } from "@/lib/billShape";
import { answerQuestion } from "@/lib/answer";
import type { Cycle } from "@/lib/forecast";
import { bcp, isLang, toLang } from "@/lib/lang";
import { chatNoReasoning, errorResponse, sarvam } from "@/lib/sarvam";

// Saaras: voice in. Three jobs:
//  - "reading":  an elder reads the meter aloud → a number
//  - "bill":     "நெட்ஃபிளிக்ஸ் மாதம் 649, 5ஆம் தேதி" → a bill (105B pulls out the fields)
//  - "question": ask anything about the bills in any of 11 languages → an answer (105B)
export const maxDuration = 60;

const today = () => new Date().toISOString().slice(0, 10);

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const audio = form.get("audio");
    const kind = String(form.get("kind") ?? "reading");
    const prefer = toLang(form.get("lang"), "ta");
    if (!(audio instanceof File)) return Response.json({ error: "No audio received." }, { status: 400 });

    const client = sarvam();
    const stt = await client.speechToText.transcribe({
      // Phones send m4a (iOS) or webm (browsers); pass the real name and type through.
      file: { data: Buffer.from(await audio.arrayBuffer()), filename: audio.name || "voice.m4a", contentType: audio.type || "audio/mp4" },
      model: "saaras:v4",
      mode: "transcribe", // normalises spoken numbers into digits
      // Questions: let Saaras detect the language. Readings and bills: the app language.
      language_code: (kind === "question" ? "unknown" : bcp(prefer)) as never,
    });
    const transcript = stt.transcript ?? "";
    const heard = String(stt.language_code ?? "").split("-")[0];

    if (kind === "reading") {
      const digits = transcript.replace(/[,\s]/g, "").match(/\d+(\.\d+)?/);
      return Response.json({ transcript, reading: digits ? Number(digits[0]) : null });
    }

    if (kind === "bill") {
      const content = await chatNoReasoning({
        temperature: 0.1,
        max_tokens: 400,
        messages: [
          {
            role: "system",
            content: `Turn what an Indian family said about a bill or subscription into JSON. Today is ${today()}.
Reply with ONLY: {"name": string, "category": one of ${JSON.stringify(CATEGORIES)}, "amount": number (rupees), "cycle": one of ${JSON.stringify(CYCLES)}, "nextDue": "YYYY-MM-DD" (the next date on or after today; "5ஆம் தேதி" / "on the 5th" means the next 5th), "subscription": boolean (true if it renews by itself, like Netflix or Hotstar)}.
Use well-known English names (Netflix, Jio, TNEB Electricity). Leave out any field that was not said.`,
          },
          { role: "user", content: transcript || "(silence)" },
        ],
      });
      const m = content.match(/\{[\s\S]*\}/);
      let raw: Record<string, unknown> = {};
      try {
        raw = m ? JSON.parse(m[0]) : {};
      } catch {}
      return Response.json({ transcript, bill: cleanBill(raw) });
    }

    const cycle = JSON.parse(String(form.get("cycle") ?? "null")) as Cycle | null;
    const bills = JSON.parse(String(form.get("bills") ?? "[]")) as unknown[];
    // Answer in the language they spoke, if Kaval speaks it; otherwise the app language.
    const answerLang = isLang(heard) ? heard : prefer;
    const answer = await answerQuestion(transcript, { cycle, bills, lang: answerLang });
    return Response.json({ transcript, lang: bcp(answerLang), answer });
  } catch (e) {
    return errorResponse(e);
  }
}
