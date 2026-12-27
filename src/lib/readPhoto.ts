import "server-only";

import { pick } from "../../mobile/src/lib/tr";
import { CATEGORIES, type CleanBill, cleanBill } from "@/lib/billShape";
import { UnreadableError, extract } from "@/lib/docai";
import type { Lang } from "@/lib/lang";

/**
 * WhatsApp copy and photo reading, shared by both WhatsApp webhooks.
 * Each message is { ta, en }; `say` renders it in the person's language
 * (from the Sarvam Translate table), or Tamil + English when we don't know it.
 */
type Msg = { ta: string; en: string };

export const say = (m: Msg, lang: Lang | null) => (lang ? pick(m, lang) : `${m.ta}\n\n${m.en}`);

export const HELP: Msg = {
  ta: "வணக்கம்! நான் காவல் 🛡️\n📷 பில்லின் புகைப்படம் அல்லது PDF, SMS, அல்லது மின் மீட்டரின் புகைப்படத்தை அனுப்புங்கள்.\n🎙 அல்லது குரல் பதிவில் சொல்லுங்கள்: \"ஏர்டெல் பில் 499, 5ஆம் தேதி\" அல்லது \"அடுத்து எந்த பில் கட்டணும்?\"",
  en: "Hi! I'm Kaval 🛡️\n📷 Send a photo or PDF of any bill, a payment SMS or your electricity meter.\n🎙 Or send a voice note: \"Airtel bill 499, due on the 5th\" or \"Which bill is due next?\"",
};
export const ADDED: Msg = { ta: "📲 காவல் ஆப்பில் சேர்க்கப்பட்டது.", en: "📲 Added to your Kaval app." };
export const LINKED: Msg = {
  ta: "இணைக்கப்பட்டது ✅ இனி காவல் எச்சரிக்கைகள் குரல் பதிவுடன் இங்கே வரும். பில் புகைப்படம் அனுப்பினால் ஆப்பில் தானாகச் சேரும்.",
  en: "Connected ✅ Kaval alerts will come here with a voice note. Bill photos you send here go straight into the app.",
};
export const BAD_CODE: Msg = {
  ta: "இந்தக் குறியீடு சரியில்லை. ஆப்பில் உள்ள குறியீட்டைச் சரிபாருங்கள்.",
  en: "That code didn't match. Check the code in the Kaval app (Me → Family).",
};
export const NOT_LINKED: Msg = {
  ta: "Kaval ஆப்பில் Family → Connect WhatsApp தட்டினால், இங்கே அனுப்பும் பில்கள் ஆப்பில் தானாகச் சேரும்.",
  en: "Tip: tap Family → Connect WhatsApp in the Kaval app and bills you send here go straight into the app.",
};
const UNCLEAR: Msg = { ta: "புகைப்படம் தெளிவாக இல்லை. மீண்டும் அனுப்புங்கள்.", en: "I couldn't read that. Please send a clearer photo." };
const UNREADABLE: Msg = { ta: "புகைப்படத்தைப் படிக்க முடியவில்லை. மீண்டும் முயலுங்கள்.", en: "Couldn't read the photo. Please try again." };
export const FAILED: Msg = { ta: "ஏதோ தவறு நடந்தது. சிறிது நேரம் கழித்து முயலுங்கள்.", en: "Something went wrong. Please try again soon." };
export const SPEND: Msg = { ta: "ஒரு முறை செலவாகச் சேமித்தோம், மாதப் பில் அல்ல.", en: "Saved as a one-time spend, not a monthly bill." };
const REMIND: Msg = { ta: "காவல் ஆப்பில் சேர்த்தால், கட்ட வேண்டிய நாளுக்கு முன் நினைவூட்டுவோம்.", en: "Add it in Kaval and we'll remind you before it's due." };

/**
 * Read the photo with Sarvam Vision. `headline` is the one-line result
 * ("Geeraas Restaurant ₹80 ✅"), `hint` the follow-up line; `bill` is set
 * when there's something worth saving in the app.
 */
export async function readPhoto(file: File, lang: Lang | null): Promise<{ headline: string; hint?: string; bill?: CleanBill }> {
  try {
    const { result } = await extract<Record<string, unknown>>(
      file,
      {
        type: "object",
        properties: {
          name: { type: "string", description: "Company or service name." },
          category: { type: "string", enum: [...CATEGORIES], description: "What kind of bill this is." },
          amount: { type: "number", description: "Total amount payable in rupees." },
          due_date: { type: "string", description: "Due or renewal date, YYYY-MM-DD." },
          meter_reading: { type: "number", description: "If this is an electricity meter display or bill: the kWh reading." },
          one_time: {
            type: "boolean",
            description: "true for a one-off purchase receipt that will not come again (restaurant, shop, groceries, fuel, medicine, taxi). false for a bill or subscription that repeats.",
          },
          receipt_date: { type: "string", description: "For a one-off receipt: the date it was paid, YYYY-MM-DD." },
        },
      },
      "An Indian household bill (photo or PDF statement; for a multi-page PDF use the bill summary on the first pages), payment SMS, subscription screenshot, or an electricity meter display.",
    );
    const b = cleanBill(result);
    if (b.meterReading && !b.amount) {
      const r = b.meterReading;
      return {
        bill: b,
        headline: say({ ta: `மீட்டர் அளவு: ${r} kWh ✅`, en: `Meter reading: ${r} kWh ✅` }, lang),
        hint: say({ ta: "500 யூனிட் கணிப்பைப் பார்க்க காவல் ஆப்பில் சேர்க்கவும்.", en: "Add it in the Kaval app to see your 500-unit forecast." }, lang),
      };
    }
    if (!b.name && !b.amount) return { headline: say(UNCLEAR, lang) };
    const amt = b.amount ? ` ₹${Math.round(b.amount).toLocaleString("en-IN")}` : "";
    if (b.oneTime) return { bill: b, headline: `${b.name ?? "Receipt"}${amt} ✅`, hint: say(SPEND, lang) };
    const due = b.nextDue ? ` · ${b.nextDue}` : "";
    return { bill: b, headline: `${b.name ?? "Bill"}${amt}${due} ✅`, hint: say(REMIND, lang) };
  } catch (e) {
    if (e instanceof UnreadableError) return { headline: say(UNREADABLE, lang) };
    console.error("[whatsapp photo]", e);
    return { headline: say(FAILED, lang) };
  }
}

/** The Twilio webhook only needs the reply text. */
export async function readPhotoReply(file: File) {
  const r = await readPhoto(file, null);
  return r.hint ? `${r.headline}\n${r.hint}` : r.headline;
}
