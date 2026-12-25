import { answerQuestion } from "@/lib/answer";
import type { Cycle } from "@/lib/forecast";
import { errorResponse } from "@/lib/sarvam";

// Typed questions for "Ask Kaval" (voice questions go through /api/listen).
export const maxDuration = 60;

const TAMIL = /[\u0B80-\u0BFF]/;

export async function POST(req: Request) {
  try {
    const { question, cycle, bills, lang, history } = (await req.json()) as {
      question?: string;
      cycle?: Cycle | null;
      bills?: unknown[];
      lang?: "ta" | "en";
      history?: { role: string; text: string }[];
    };
    const q = String(question ?? "").trim().slice(0, 500);
    if (!q) return Response.json({ error: "Ask a question first." }, { status: 400 });
    // Answer in the language the question was typed in; fall back to the app language.
    const answerLang = TAMIL.test(q) ? "ta-IN" : lang === "ta" && !/[a-z]{3,}/i.test(q) ? "ta-IN" : "en-IN";
    const answer = await answerQuestion(q, { cycle, bills, lang: answerLang, history });
    return Response.json({ answer, lang: answerLang });
  } catch (e) {
    return errorResponse(e);
  }
}
