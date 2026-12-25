import { CATEGORIES, CYCLES, cleanBill } from "@/lib/billShape";
import { forecast, type Cycle } from "@/lib/forecast";
import { chatNoReasoning, errorResponse, sarvam } from "@/lib/sarvam";
import { TN_DOMESTIC, cliffPenalty } from "@/lib/tariff";

// Saaras: voice in. Three jobs:
//  - "reading":  an elder reads the meter aloud → a number
//  - "bill":     "நெட்ஃபிளிக்ஸ் மாதம் 649, 5ஆம் தேதி" → a bill (105B pulls out the fields)
//  - "question": ask anything about the bills in Tamil or English → an answer (105B)
export const maxDuration = 60;

const today = () => new Date().toISOString().slice(0, 10);

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const audio = form.get("audio");
    const kind = String(form.get("kind") ?? "reading");
    const prefer = String(form.get("lang") ?? "");
    if (!(audio instanceof File)) return Response.json({ error: "No audio received." }, { status: 400 });

    const client = sarvam();
    const stt = await client.speechToText.transcribe({
      // Phones send m4a (iOS) or webm (browsers); pass the real name and type through.
      file: { data: Buffer.from(await audio.arrayBuffer()), filename: audio.name || "voice.m4a", contentType: audio.type || "audio/mp4" },
      model: "saaras:v4",
      mode: "transcribe", // normalises spoken numbers into digits
      language_code: kind === "question" ? "unknown" : prefer === "en" ? "en-IN" : "ta-IN",
    });
    const transcript = stt.transcript ?? "";
    const lang = (stt.language_code as string | undefined) ?? "ta-IN";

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
    const f = cycle ? forecast(cycle) : null;
    const answerLang = lang.startsWith("en") ? "en-IN" : "ta-IN";

    const res = await client.chat.completionsV2({
      model: "sarvam-105b",
      reasoning_effort: "low",
      temperature: 0.3,
      max_tokens: 3000, // reasoning tokens count against this
      messages: [
        {
          role: "system",
          content: `You help Tamil Nadu families with their household bills and subscriptions. Today is ${today()}.
Electricity tariff: bimonthly; at or under ${TN_DOMESTIC.cliff} units the cheaper schedule applies, and crossing it by even one unit adds about Rs ${cliffPenalty()}.
Electricity status: ${JSON.stringify(f)}.
Bills and subscriptions: ${JSON.stringify(bills).slice(0, 4000)}.
Reply in ${answerLang === "ta-IN" ? "simple spoken Tamil (Tamil script)" : "simple English"}, at most 3 short sentences, with digits for numbers. No markdown.`,
        },
        { role: "user", content: transcript || "(silence)" },
      ],
    });
    const answer = (res.choices?.[0]?.message?.content ?? "").trim();
    return Response.json({ transcript, lang: answerLang, answer });
  } catch (e) {
    return errorResponse(e);
  }
}
