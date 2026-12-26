import STRINGS from "../i18n/strings.json";
import type { Lang } from "./langs";

/**
 * Every English string in the app, translated once into the other 10
 * languages with Sarvam Translate (`npm run i18n` at the repo root writes
 * i18n/strings.json). Tamil copy written by hand wins over the machine one.
 *
 * Strings built from templates ("{0} is due soon") are matched by pattern,
 * so `tr(\`${name} is due soon\`, "hi")` still finds its translation.
 */
type Table = Record<string, Partial<Record<Lang, string>>>;
const table = STRINGS as Table;

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const templates = Object.keys(table)
  .filter((k) => /\{\d+\}/.test(k))
  .map((key) => {
    const parts = key.split(/\{(\d+)\}/);
    const order: number[] = [];
    let src = "^";
    parts.forEach((p, i) => {
      if (i % 2) {
        src += "(.+?)";
        order.push(Number(p));
      } else src += esc(p);
    });
    return { key, re: new RegExp(`${src}$`, "s"), order, fixed: parts.filter((_, i) => i % 2 === 0).join("").length };
  })
  // Most specific (longest fixed text) first.
  .sort((a, b) => b.fixed - a.fixed);

const cache = new Map<string, string>();

export function tr(en: string, lang: Lang): string {
  if (lang === "en" || !en) return en;
  const hit = table[en]?.[lang];
  if (hit) return hit;
  const ck = `${lang}\u0000${en}`;
  const c = cache.get(ck);
  if (c !== undefined) return c;
  let out = en;
  for (const t of templates) {
    const m = en.match(t.re);
    if (!m) continue;
    const tx = table[t.key]?.[lang];
    if (tx) out = tx.replace(/\{(\d+)\}/g, (all, i) => (t.order.indexOf(Number(i)) >= 0 ? m[t.order.indexOf(Number(i)) + 1] : all));
    break;
  }
  cache.set(ck, out);
  return out;
}

/** Copy written as { ta, en }: hand-written Tamil, the rest from the table. */
export const pick = (o: { ta: string; en: string }, lang: Lang) => (lang === "ta" ? o.ta : tr(o.en, lang));

/** Hand-written Tamil and English inline; every other language from the table. */
export const L = (lang: Lang, ta: string, en: string) => (lang === "ta" ? ta : tr(en, lang));
