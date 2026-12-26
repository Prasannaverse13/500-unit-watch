import "server-only";

import { LANGS, bcp, fromBcp, isLang, langInfo, scriptLang, type Bcp, type Lang } from "../../mobile/src/lib/langs";
import { sarvam } from "./sarvam";

// The server speaks the same 11 languages as the app (mobile/src/lib/langs.ts).
export { LANGS, bcp, fromBcp, isLang, langInfo, scriptLang, type Bcp, type Lang };

/** Accepts "hi", "hi-IN" or anything else (→ fallback). */
export function toLang(v: unknown, fallback: Lang = "en"): Lang {
  return typeof v === "string" ? fromBcp(v, fallback) : fallback;
}

/** The Bulbul v4 voice for a language. */
export const voiceFor = (l: Lang) => langInfo(l).voice;

/** Sarvam Translate at request time, for text the model wrote in English. */
export async function translateText(text: string, to: Lang): Promise<string> {
  if (to === "en" || !text.trim()) return text;
  const res = await sarvam().text.translate({
    input: text.slice(0, 1900),
    source_language_code: "en-IN",
    target_language_code: bcp(to) as never,
    model: "sarvam-translate:v1",
    numerals_format: "international",
  });
  return res.translated_text?.trim() || text;
}
