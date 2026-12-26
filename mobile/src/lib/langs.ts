/**
 * The 11 languages Kaval speaks end to end: app text (Sarvam Translate),
 * voice in (Saaras v4), voice out (Bulbul v4) and answers (Sarvam 105B).
 * Shared with the server (alerts and WhatsApp replies use the same list).
 */
export const LANGS = [
  { code: "en", bcp: "en-IN", native: "English", english: "English", voice: "ishita_en_customer" },
  { code: "hi", bcp: "hi-IN", native: "हिन्दी", english: "Hindi", voice: "aarti_hi_customer" },
  { code: "ta", bcp: "ta-IN", native: "தமிழ்", english: "Tamil", voice: "meenakshi_ta_narration" },
  { code: "te", bcp: "te-IN", native: "తెలుగు", english: "Telugu", voice: "kavitha_te_conversation" },
  { code: "kn", bcp: "kn-IN", native: "ಕನ್ನಡ", english: "Kannada", voice: "chaitra_kn_conversation" },
  { code: "ml", bcp: "ml-IN", native: "മലയാളം", english: "Malayalam", voice: "anagha_ml_companion" },
  { code: "bn", bcp: "bn-IN", native: "বাংলা", english: "Bengali", voice: "roopa_bn_conversational" },
  { code: "mr", bcp: "mr-IN", native: "मराठी", english: "Marathi", voice: "ishita_mr_conversational" },
  { code: "gu", bcp: "gu-IN", native: "ગુજરાતી", english: "Gujarati", voice: "pooja_gu_customer" },
  { code: "pa", bcp: "pa-IN", native: "ਪੰਜਾਬੀ", english: "Punjabi", voice: "anand_pa_customer" },
  { code: "od", bcp: "od-IN", native: "ଓଡ଼ିଆ", english: "Odia", voice: "subhashree_or_customer" },
] as const;

export type Lang = (typeof LANGS)[number]["code"];
export type Bcp = (typeof LANGS)[number]["bcp"];

const BY_CODE = Object.fromEntries(LANGS.map((l) => [l.code, l])) as Record<Lang, (typeof LANGS)[number]>;

export const isLang = (v: unknown): v is Lang => typeof v === "string" && v in BY_CODE;
export const langInfo = (l: Lang) => BY_CODE[l] ?? BY_CODE.en;
export const bcp = (l: Lang): Bcp => langInfo(l).bcp;
/** "ta-IN" → "ta"; anything unknown → fallback */
export const fromBcp = (code: string | null | undefined, fallback: Lang = "en"): Lang => {
  const c = (code ?? "").split("-")[0];
  return isLang(c) ? c : fallback;
};

/** Which language a piece of typed text is in, from its script. Latin text returns null. */
export function scriptLang(text: string): Lang | null {
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta";
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn";
  if (/[\u0D00-\u0D7F]/.test(text)) return "ml";
  if (/[\u0980-\u09FF]/.test(text)) return "bn";
  if (/[\u0A80-\u0AFF]/.test(text)) return "gu";
  if (/[\u0A00-\u0A7F]/.test(text)) return "pa";
  if (/[\u0B00-\u0B7F]/.test(text)) return "od";
  // Devanagari is shared by Hindi and Marathi: Hindi unless told otherwise.
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  return null;
}
