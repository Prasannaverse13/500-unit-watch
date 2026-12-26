import { answerQuestion } from "@/lib/answer";
import type { Cycle } from "@/lib/forecast";
import { bcp, scriptLang, toLang } from "@/lib/lang";
import { errorResponse } from "@/lib/sarvam";

// Typed questions for "Ask Kaval" (voice questions go through /api/listen).
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const { question, cycle, bills, lang, history } = (await req.json()) as {
      question?: string;
      cycle?: Cycle | null;
      bills?: unknown[];
      lang?: string;
      history?: { role: string; text: string }[];
    };
    const q = String(question ?? "").trim().slice(0, 500);
    if (!q) return Response.json({ error: "Ask a question first." }, { status: 400 });
    // Answer in the language the question was typed in; fall back to the app language.
    // Typed in an Indian script → that language; typed in English words → English;
    // otherwise (numbers, romanised words) the app language.
    const appLang = toLang(lang, "en");
    const answerLang = scriptLang(q) ?? (/[a-z]{3,}/i.test(q) ? "en" : appLang);
    const answer = await answerQuestion(q, { cycle, bills, lang: answerLang, history });
    return Response.json({ answer, lang: bcp(answerLang) });
  } catch (e) {
    return errorResponse(e);
  }
}
