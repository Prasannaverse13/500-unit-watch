import { L , pick } from "./tr";
import { relDays } from "./dates";
import { totalAtRisk, type Trap } from "./traps";
import type { Lang } from "./types";


const rs = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** WhatsApp text: short, numbered, the money first. */
export function digestText(traps: Trap[], lang: Lang) {
  const top = traps.slice(0, 5);
  const total = totalAtRisk(traps);
  if (!top.length) return L(lang, "காவல்: இந்த வாரம் எந்தப் பொறியும் இல்லை. 👍", "Kaval: no money traps this week. 👍");
  const head =
    L(lang, `காவல் எச்சரிக்கை 🛡️\nஅடுத்த 30 நாளில் ${rs(total)} மிச்சப்படுத்தலாம்.`, `Kaval alert 🛡️\nYou can keep ${rs(total)} in the next 30 days.`);
  const lines = top.map((t, i) => `${i + 1}. ${pick(t.title, lang)} (${relDays(t.days, lang)})\n   ${pick(t.action, lang)}`);
  return [head, "", ...lines].join("\n");
}

/** One alert, ready to forward on WhatsApp. */
export function trapText(t: Trap, lang: Lang) {
  const head = L(lang, "காவல் எச்சரிக்கை 🛡️", "Kaval alert 🛡️");
  const keep = t.saving > 0 ? (L(lang, `\n${rs(t.saving)} மிச்சப்படுத்தலாம்.`, `\nYou can keep ${rs(t.saving)}.`)) : "";
  return `${head}\n${pick(t.title, lang)} (${relDays(t.days, lang)})\n${pick(t.action, lang)}${keep}`;
}

/** Spoken version for Bulbul: no emoji, no numbering, at most 3 traps, under 500 characters. */
export function digestSpeech(traps: Trap[], lang: Lang) {
  const top = traps.slice(0, 3);
  const total = totalAtRisk(traps);
  if (!top.length) return L(lang, "இந்த வாரம் எந்தப் பிரச்சனையும் இல்லை.", "No money traps this week.");
  const head = L(lang, `அடுத்த 30 நாளில் ${Math.round(total)} ரூபாய் மிச்சப்படுத்தலாம்.`, `You can keep ${Math.round(total)} rupees in the next 30 days.`);
  const body = top.map((t) => `${pick(t.title, lang)}. ${pick(t.action, lang)}`).join(" ");
  const spoken = L(lang, "$1 ரூபாய்", "$1 rupees");
  // If the sentence already says "rupees" after the amount, don't say it twice.
  const word = spoken.replace("$1", "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return `${head} ${body}`
    .replace(/₹([\d,]+)/g, spoken)
    .replace(new RegExp(`${word}\\s+(${word}\\S*)`, "gu"), "$1")
    .slice(0, 480);
}
