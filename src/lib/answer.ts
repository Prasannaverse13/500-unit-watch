import "server-only";

import { forecast, type Cycle } from "./forecast";
import { type Lang, langInfo } from "./lang";
import { sarvam } from "./sarvam";
import { TN_DOMESTIC, cliffPenalty } from "./tariff";

/**
 * Sarvam 105B answers a family's question about their bills, in any of the
 * 11 Kaval languages. Used by voice questions (/api/listen) and typed ones (/api/ask).
 */
/** Sarvam 105B now and then spends its whole budget reasoning and returns no text: ask once more. */
export async function answerQuestion(question: string, ctx: { cycle?: Cycle | null; bills?: unknown[]; lang: Lang; history?: { role: string; text: string }[] }) {
  return (await answerOnce(question, ctx)) || (await answerOnce(question, ctx));
}

async function answerOnce(question: string, ctx: { cycle?: Cycle | null; bills?: unknown[]; lang: Lang; history?: { role: string; text: string }[] }) {
  const f = ctx.cycle ? forecast(ctx.cycle) : null;
  const today = new Date().toISOString().slice(0, 10);
  const history = (ctx.history ?? []).slice(-6).map((m) => ({ role: m.role === "user" ? ("user" as const) : ("assistant" as const), content: m.text.slice(0, 600) }));
  const res = await sarvam().chat.completionsV2({
    model: "sarvam-105b",
    reasoning_effort: "low",
    temperature: 0.3,
    max_tokens: 3000, // reasoning tokens count against this
    messages: [
      {
        role: "system",
        content: `You are Kaval, a warm helper for Indian families with their household bills and subscriptions. Today is ${today}.
Electricity tariff: bimonthly; at or under ${TN_DOMESTIC.cliff} units the cheaper schedule applies, and crossing it by even one unit adds about Rs ${cliffPenalty()}.
Electricity status: ${JSON.stringify(f)}.
Bills and subscriptions: ${JSON.stringify(ctx.bills ?? []).slice(0, 4000)}.
How Kaval works (use this when they ask how to add bills, connect, or use the app; never send them to a "help center"):
- On WhatsApp: a photo or PDF of a bill, or a voice note like "Airtel bill 499, due on the 5th", sent to the Kaval number is read and added to the Kaval app by itself. One-off receipts (restaurant, shop) are saved as one-time spends.
- Joining: in the app, Me → Family & WhatsApp → Connect WhatsApp shows a code; sending "KAVAL <code>" from WhatsApp links that number. A joined number needs nothing else: the app picks up new bills when it is opened.
- In the app: Bills → Add a bill (photo, voice or typing); the Bills tab lists them; Ask answers questions by voice; alerts come before due dates and before the 500-unit electricity jump.
Reply in ${ctx.lang === "en" ? "simple English" : `simple spoken ${langInfo(ctx.lang).english} (in ${langInfo(ctx.lang).english} script)`}, at most 3 short sentences, with digits for numbers. No markdown. If you don't know, say so.`,
      },
      ...history,
      { role: "user", content: question || "(silence)" },
    ],
  });
  return (res.choices?.[0]?.message?.content ?? "").trim();
}
