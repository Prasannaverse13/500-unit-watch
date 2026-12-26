// Translate every English string in the app (and the server's WhatsApp copy)
// into the other 10 Kaval languages with Sarvam Translate, once.
//   npm run i18n          → fill in what's missing in mobile/src/i18n/strings.json
//   npm run i18n -- --all → translate everything again
// Strings are found in: L(lang, ta, en) calls, tr("...") calls, and object
// literals that have both `ta` and `en` (their `en` text, or `en` string arrays).
// Template literals become "{0}…{1}" patterns that tr() matches at runtime.
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const OUT = path.join(ROOT, "mobile/src/i18n/strings.json");
const LANGS = ["hi", "ta", "te", "kn", "ml", "bn", "mr", "gu", "pa", "od"];
const DIRS = ["mobile/src", "src"];
const ALL = process.argv.includes("--all");

function loadKey() {
  if (process.env.SARVAM_API_KEY) return process.env.SARVAM_API_KEY;
  const env = fs.readFileSync(path.join(ROOT, ".env.local"), "utf8");
  const m = env.match(/^SARVAM_API_KEY=(.*)$/m);
  if (!m) throw new Error("SARVAM_API_KEY not found in .env.local");
  return m[1].trim().replace(/^"|"$/g, "");
}

// ---------- 1. find strings ----------
function files(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!["node_modules", "i18n", ".next"].includes(e.name)) out.push(...files(p));
    } else if (/\.(ts|tsx)$/.test(e.name) && !e.name.endsWith(".d.ts")) out.push(p);
  }
  return out;
}

function keysOf(node) {
  if (!node) return [];
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
  if (ts.isTemplateExpression(node)) {
    let s = node.head.text;
    node.templateSpans.forEach((span, i) => (s += `{${i}}` + span.literal.text));
    return [s];
  }
  if (ts.isConditionalExpression(node)) return [...keysOf(node.whenTrue), ...keysOf(node.whenFalse)];
  if (ts.isParenthesizedExpression(node)) return keysOf(node.expression);
  if (ts.isArrayLiteralExpression(node)) return node.elements.flatMap(keysOf);
  return [];
}

const found = new Set();
for (const dir of DIRS) {
  for (const file of files(path.join(ROOT, dir))) {
    const src = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (n) => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
        if (n.expression.text === "L" && n.arguments.length >= 3) keysOf(n.arguments[2]).forEach((k) => found.add(k));
        if (n.expression.text === "tr" && n.arguments.length >= 1) keysOf(n.arguments[0]).forEach((k) => found.add(k));
      }
      if (ts.isObjectLiteralExpression(n)) {
        const props = new Map(n.properties.filter(ts.isPropertyAssignment).map((p) => [p.name.getText(src), p.initializer]));
        if (props.has("ta") && props.has("en")) keysOf(props.get("en")).forEach((k) => found.add(k));
      }
      ts.forEachChild(n, visit);
    };
    visit(src);
  }
}
// Only text worth translating: has letters, isn't a bare placeholder.
const keys = [...found].filter((k) => /[A-Za-z]{2,}/.test(k.replace(/\{\d+\}/g, ""))).sort();
console.log(`${keys.length} strings found`);

// ---------- 2. translate what's missing ----------
const KEY = loadKey();
const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
const table = Object.fromEntries(keys.map((k) => [k, ALL ? {} : { ...(old[k] ?? {}) }]));

async function translate(text, lang, tries = 3) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch("https://api.sarvam.ai/translate", {
      method: "POST",
      headers: { "api-subscription-key": KEY, "content-type": "application/json" },
      body: JSON.stringify({ input: text, source_language_code: "en-IN", target_language_code: `${lang}-IN`, model: "sarvam-translate:v1", numerals_format: "international" }),
    });
    if (r.ok) return (await r.json()).translated_text;
    if (r.status === 429 || r.status >= 500) await new Promise((res) => setTimeout(res, 1500 * (i + 1)));
    else throw new Error(`translate ${lang}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  }
  throw new Error(`translate ${lang}: gave up`);
}

// Machine translation adds a full stop / danda to short labels and sometimes drops a closing bracket.
function tidy(en, out) {
  let t = out.trim();
  if (!/[.!?।]$/.test(en.trim())) t = t.replace(/\s*[.।|]+$/u, "").trim();
  // "{0}" is already "₹8,420": drop a currency word the translator added after it.
  if (!/rupee/i.test(en)) t = t.replace(/(\{\d+\})\s*(?:रुपये|रुपए|रूपये|টাকা|ரூபாய்|రూపాయలు|ರೂಪಾಯಿ|രൂപ|रुपयांचे|रुपये|રૂપિયા|ਰੁਪਏ|ଟଙ୍କା)(?=[\s,.।|]|$)/gu, "$1");
  const need = (en.match(/\)/g) ?? []).length - (t.match(/\)/g) ?? []).length;
  if (need > 0 && en.trim().endsWith(")")) t += ")".repeat(need);
  return t;
}

const holes = (s) => (s.match(/\{\d+\}|\{[a-z]\}/g) ?? []).sort().join();
const ok = (en, out) => typeof out === "string" && out.trim() && holes(en) === holes(out);

// Numbered batches of short single-line strings; anything that doesn't come back cleanly goes alone.
function batches(list) {
  const out = [];
  let cur = [];
  let len = 0;
  for (const k of list) {
    if (k.includes("\n") || k.length > 400) {
      out.push([k]);
      continue;
    }
    if (cur.length && (len + k.length > 900 || cur.length >= 20)) {
      out.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(k);
    len += k.length + 6;
  }
  if (cur.length) out.push(cur);
  return out;
}

async function runBatch(lang, group) {
  if (group.length === 1) {
    const out = await translate(group[0], lang);
    if (ok(group[0], out)) table[group[0]][lang] = out.trim();
    return;
  }
  const text = group.map((k, i) => `${i + 1}. ${k}`).join("\n");
  const out = await translate(text, lang);
  const lines = out.split("\n").map((l) => l.trim()).filter(Boolean);
  const parsed = new Map();
  for (const l of lines) {
    const m = l.match(/^(\d+)[.)।]\s*(.*)$/);
    if (m) parsed.set(Number(m[1]), m[2]);
  }
  for (let i = 0; i < group.length; i++) {
    const got = parsed.get(i + 1);
    if (parsed.size === group.length && ok(group[i], got)) table[group[i]][lang] = got;
    else {
      const single = await translate(group[i], lang);
      if (ok(group[i], single)) table[group[i]][lang] = single.trim();
    }
  }
}

async function pool(tasks, n) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < tasks.length) await tasks[i++](); }));
}

for (const lang of LANGS) {
  const missing = keys.filter((k) => !table[k][lang]);
  if (!missing.length) continue;
  const groups = batches(missing);
  process.stdout.write(`${lang}: ${missing.length} strings in ${groups.length} calls… `);
  await pool(groups.map((g) => () => runBatch(lang, g).catch((e) => console.error(`\n  ${e.message}`))), 2);
  console.log(`${keys.filter((k) => table[k][lang]).length}/${keys.length} done`);
  fs.writeFileSync(OUT, JSON.stringify(table, null, 1) + "\n");
}
for (const k of keys) for (const l of LANGS) if (table[k][l]) table[k][l] = tidy(k, table[k][l]);
fs.writeFileSync(OUT, JSON.stringify(table, null, 1) + "\n");
console.log(`wrote ${path.relative(ROOT, OUT)}`);
