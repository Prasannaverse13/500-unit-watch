import { forecast, type Cycle } from "@/lib/forecast";
import { errorResponse, sarvam } from "@/lib/sarvam";
import { TN_DOMESTIC, cliffPenalty } from "@/lib/tariff";

// Saaras: voice in. Two jobs:
//  - "reading": an elder reads the meter aloud ("நாலாயிரத்து முன்னூற்று பன்னிரண்டு") → a number
//  - "question": ask anything about this bill in Tamil or English → a spoken answer (via Sarvam 105B)
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const audio = form.get("audio");
    const kind = String(form.get("kind") ?? "reading");
    if (!(audio instanceof File)) return Response.json({ error: "No audio received." }, { status: 400 });

    const client = sarvam();
    const stt = await client.speechToText.transcribe({
      file: { data: Buffer.from(await audio.arrayBuffer()), filename: "voice.webm", contentType: audio.type || "audio/webm" },
      model: "saaras:v4",
      mode: "transcribe", // normalises spoken numbers into digits
      language_code: kind === "reading" ? "ta-IN" : "unknown",
    });
    const transcript = stt.transcript ?? "";
    const lang = (stt.language_code as string | undefined) ?? "ta-IN";

    if (kind === "reading") {
      const digits = transcript.replace(/[,\s]/g, "").match(/\d+(\.\d+)?/);
      return Response.json({ transcript, reading: digits ? Number(digits[0]) : null });
    }

    const cycle = JSON.parse(String(form.get("cycle") ?? "null")) as Cycle | null;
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
          content: `You help Tamil Nadu families understand their electricity bill. Tariff: bimonthly; at or under ${TN_DOMESTIC.cliff} units the cheaper schedule applies, and crossing it by even one unit adds about Rs ${cliffPenalty()}. Household status: ${JSON.stringify(f)}. Reply in ${answerLang === "ta-IN" ? "simple spoken Tamil (Tamil script)" : "simple English"}, at most 3 short sentences, with digits for numbers. No markdown.`,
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
