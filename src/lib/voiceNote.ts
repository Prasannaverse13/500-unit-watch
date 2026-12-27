import "server-only";

import { answerQuestion } from "@/lib/answer";
import { CATEGORIES, CYCLES, cleanBill, type CleanBill } from "@/lib/billShape";
import type { Snapshot } from "@/lib/household";
import { bcp, isLang, type Lang } from "@/lib/lang";
import { chatNoReasoning, sarvam } from "@/lib/sarvam";

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Saaras v4 speech to text. `lang` null lets Saaras detect the language.
 * Saaras takes "audio/ogg" but not "audio/ogg; codecs=opus" (what WhatsApp
 * voice notes say), so the codec part is dropped.
 */
export async function transcribe(data: Buffer, filename: string, contentType: string, lang: Lang | null) {
  const stt = await sarvam().speechToText.transcribe({
    file: { data, filename, contentType: contentType.split(";")[0].trim() || "audio/mp4" },
    model: "saaras:v4",
    mode: "transcribe", // normalises spoken numbers into digits
    language_code: (lang ? bcp(lang) : "unknown") as never,
  });
  const heard = String(stt.language_code ?? "").split("-")[0];
  return { transcript: stt.transcript ?? "", heard: isLang(heard) ? heard : null };
}

/** What someone said about a bill, as bill fields (Sarvam 105B). */
export async function billFromSpeech(transcript: string): Promise<CleanBill> {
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
  return cleanBill(parseJson(content));
}

function parseJson(content: string): Record<string, unknown> {
  const m = content.match(/\{[\s\S]*\}/);
  try {
    return m ? JSON.parse(m[0]) : {};
  } catch {
    return {};
  }
}

export type VoiceNote =
  | { kind: "empty"; transcript: string; lang: Lang }
  | { kind: "bill"; transcript: string; lang: Lang; bill: CleanBill }
  | { kind: "answer"; transcript: string; lang: Lang; answer: string };

/**
 * A WhatsApp voice note to Kaval. Either it tells Kaval about a bill or a
 * payment ("Airtel bill 499, due on the 5th", "paid 320 at the hotel") and it
 * goes to the app, or it is a question and Kaval answers from the family's bills.
 */
export async function readVoiceNote(file: File, home: Snapshot | null, fallback: Lang): Promise<VoiceNote> {
  const { transcript, heard } = await transcribe(Buffer.from(await file.arrayBuffer()), file.name || "voice.ogg", file.type || "audio/ogg", null);
  const lang = heard ?? fallback;
  if (!transcript.trim()) return { kind: "empty", transcript, lang };

  const sorted = parseJson(
    await chatNoReasoning({
      temperature: 0.1,
      max_tokens: 400,
      messages: [
        {
          role: "system",
          content: `An Indian family sent a voice note to Kaval, their bills helper. Today is ${today()}. Decide what it is.
Reply with ONLY JSON:
- If they are telling Kaval about a bill, subscription or payment, with an amount: {"intent": "bill", "name": string, "category": one of ${JSON.stringify(CATEGORIES)}, "amount": number (rupees), "cycle": one of ${JSON.stringify(CYCLES)}, "nextDue": "YYYY-MM-DD" (next date on or after today), "subscription": boolean, "one_time": boolean (true for a one-off spend like a restaurant, shop, fuel or medicine), "receipt_date": "YYYY-MM-DD" (for a one-off spend, when it was paid; today if not said)}. Use well-known English names. Leave out fields that were not said.
- Otherwise (a question, a greeting, anything else): {"intent": "question"}.`,
        },
        { role: "user", content: transcript },
      ],
    }),
  );

  if (sorted.intent === "bill") {
    const bill = cleanBill(sorted);
    if (bill.amount) return { kind: "bill", transcript, lang, bill };
  }
  const answer = await answerQuestion(transcript, { cycle: home?.meter ?? null, bills: home?.bills ?? [], lang });
  return { kind: "answer", transcript, lang, answer };
}
