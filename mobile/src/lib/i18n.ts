import { pick } from "./tr";
import type { BillCycle, Category, Lang } from "./types";

const dict = {
  appName: { ta: "காவல்", en: "Kaval" },
  tagline: { ta: "ஒவ்வொரு பில்லையும் காக்கிறது", en: "Guards every bill" },
  atRisk: { ta: "அடுத்த 30 நாளில் மிச்சப்படுத்தலாம்", en: "You can keep in the next 30 days" },
  trapsFound: { ta: "{n} பொறிகள் கண்டறியப்பட்டன", en: "{n} traps found" },
  noTraps: { ta: "எல்லாம் சரியாக உள்ளது", en: "Nothing to worry about" },
  perMonth: { ta: "மாதம் சராசரி", en: "Monthly average" },
  active: { ta: "பில்கள்", en: "Bills" },
  addBill: { ta: "பில் சேர்க்க", en: "Add a bill" },
  listen: { ta: "தமிழில் கேளுங்கள்", en: "Listen" },
  traps: { ta: "பொறிகள்", en: "Traps" },
  upNext: { ta: "அடுத்து வருவது", en: "Up next" },
  bills: { ta: "பில்கள்", en: "Bills" },
  settings: { ta: "அமைப்பு", en: "Settings" },
  home: { ta: "முகப்பு", en: "Home" },
  electricity: { ta: "மின்சாரம்", en: "Electricity" },
  units: { ta: "யூனிட்", en: "units" },
  of500: { ta: "/ 500 யூனிட்", en: "/ 500 units" },
  chance: { ta: "தாண்டும் வாய்ப்பு", en: "Chance of crossing" },
  projected: { ta: "சுழற்சி முடிவில்", en: "By cycle end" },
  safePerDay: { ta: "தினமும் இதற்குள்", en: "Safe per day" },
  daysLeft: { ta: "மீதி நாட்கள்", en: "Days left" },
  bill: { ta: "பில் தொகை", en: "Bill" },
  addReading: { ta: "மீட்டர் அளவு சேர்க்க", en: "Add meter reading" },
  setupMeter: { ta: "மின் மீட்டரைக் கண்காணிக்க", en: "Watch the electricity meter" },
  setupMeterBody: {
    ta: "500 யூனிட்டைத் தாண்டினால் ஒரு யூனிட்டுக்கே ₹243 கூடுதல். கடைசி பில்லின் மீட்டர் அளவைச் சேர்த்தால் முன்கூட்டியே எச்சரிக்கிறோம்.",
    en: "Crossing 500 units costs ₹243 more for one extra unit. Add the reading from your last bill and we warn you early.",
  },
  photo: { ta: "புகைப்படம் எடுக்க", en: "Take a photo" },
  photoHint: { ta: "பில், SMS அல்லது ஸ்கிரீன்ஷாட்", en: "Bill, SMS or screenshot" },
  gallery: { ta: "கேலரியிலிருந்து", en: "From gallery" },
  speak: { ta: "தமிழில் சொல்லுங்கள்", en: "Say it" },
  speakHint: { ta: "\"நெட்ஃபிளிக்ஸ் மாதம் 649, 5ஆம் தேதி\"", en: "\"Netflix 649 a month, on the 5th\"" },
  type: { ta: "தட்டச்சு செய்ய", en: "Type it" },
  stop: { ta: "நிறுத்த", en: "Stop" },
  reading: { ta: "படிக்கிறது…", en: "Reading…" },
  name: { ta: "பெயர்", en: "Name" },
  amount: { ta: "தொகை (₹)", en: "Amount (₹)" },
  due: { ta: "கட்ட வேண்டிய / புதுப்பிக்கும் நாள்", en: "Due or renewal date" },
  category: { ta: "வகை", en: "Category" },
  howOften: { ta: "எவ்வளவு முறை", en: "How often" },
  isSub: { ta: "தானாகப் புதுப்பிக்கும் சந்தா", en: "Renews on its own" },
  isTrial: { ta: "இலவச சோதனை", en: "Free trial" },
  lateFee: { ta: "தாமதக் கட்டணம் (₹)", en: "Late fee (₹)" },
  save: { ta: "சேமிக்க", en: "Save" },
  cancel: { ta: "ரத்து", en: "Cancel" },
  delete: { ta: "நீக்க", en: "Delete" },
  markPaid: { ta: "கட்டிவிட்டேன்", en: "I paid it" },
  usedToday: { ta: "இன்று பயன்படுத்தினோம்", en: "We used it today" },
  lastUsed: { ta: "கடைசியாகப் பயன்படுத்தியது", en: "Last used" },
  never: { ta: "தெரியவில்லை", en: "Not known" },
  history: { ta: "முன்பு கட்டியது", en: "Paid before" },
  whatsapp: { ta: "வாட்ஸ்அப் எச்சரிக்கை", en: "WhatsApp alerts" },
  whatsappBody: {
    ta: "அம்மா, அப்பாவின் வாட்ஸ்அப்புக்கு தமிழில் எச்சரிக்கை அனுப்பலாம். முதலில் அவர்கள் Twilio எண்ணுக்கு join குறியீட்டை ஒருமுறை அனுப்ப வேண்டும்.",
    en: "Send alerts to a parent's WhatsApp in their language. They join the Kaval number once.",
  },
  phone: { ta: "வாட்ஸ்அப் எண் (+91…)", en: "WhatsApp number (+91…)" },
  sendNow: { ta: "இப்போது அனுப்ப", en: "Send alert now" },
  sent: { ta: "அனுப்பப்பட்டது", en: "Sent" },
  language: { ta: "மொழி", en: "Language" },
  sample: { ta: "மாதிரி வீட்டைக் காட்ட", en: "Load a sample home" },
  clear: { ta: "எல்லாவற்றையும் அழிக்க", en: "Clear everything" },
  remindersOn: { ta: "{n} நினைவூட்டல்கள் அமைக்கப்பட்டன", en: "{n} reminders set" },
  emptyTitle: { ta: "முதல் பில்லைச் சேர்க்கவும்", en: "Add your first bill" },
  emptyBody: {
    ta: "பில்லின் புகைப்படம் எடுங்கள் அல்லது தமிழில் சொல்லுங்கள். தாமதக் கட்டணம், மறந்த சந்தா, மின் கட்டண உயர்வு என எல்லாவற்றையும் கண்காணிக்கிறோம்.",
    en: "Photograph a bill or just say it. We watch for late fees, forgotten subscriptions, price hikes and the electricity cliff.",
  },
  plan: { ta: "மிச்சப்படுத்தும் திட்டம்", en: "Saving plan" },
  makePlan: { ta: "திட்டம் உருவாக்க", en: "Make my plan" },
  ask: { ta: "கேள்வி கேளுங்கள்", en: "Ask a question" },
  askHint: { ta: "\"இந்த மாசம் கரண்ட் பில் எவ்வளவு?\"", en: "\"How much will this bill be?\"" },
  yearly: { ta: "வருடத்துக்கு {v}", en: "{v} a year" },
  saveUpTo: { ta: "{v} மிச்சம்", en: "Keep {v}" },
  server: { ta: "சர்வர்", en: "Server" },
  poweredBy: { ta: "Sarvam AI மூலம் இயங்குகிறது", en: "Powered by Sarvam AI" },
} as const;

export type Key = keyof typeof dict;

export function t(lang: Lang, key: Key, vars?: Record<string, string | number>) {
  let s: string = pick(dict[key], lang);
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

export const CATEGORY: Record<Category, { ta: string; en: string }> = {
  electricity: { ta: "மின்சாரம்", en: "Electricity" },
  mobile: { ta: "மொபைல்", en: "Mobile" },
  broadband: { ta: "இணையம்", en: "Broadband" },
  dth: { ta: "டிவி / DTH", en: "TV / DTH" },
  ott: { ta: "வீடியோ ஆப்", en: "Video apps" },
  music: { ta: "இசை", en: "Music" },
  insurance: { ta: "காப்பீடு", en: "Insurance" },
  emi: { ta: "EMI / கடன்", en: "EMI / Loan" },
  credit_card: { ta: "கிரெடிட் கார்டு", en: "Credit card" },
  gas: { ta: "கேஸ்", en: "Gas" },
  water: { ta: "தண்ணீர்", en: "Water" },
  rent: { ta: "வாடகை", en: "Rent" },
  school: { ta: "பள்ளிக் கட்டணம்", en: "School fees" },
  other: { ta: "மற்றவை", en: "Other" },
};

export const CYCLE: Record<BillCycle, { ta: string; en: string }> = {
  monthly: { ta: "மாதம்", en: "Monthly" },
  bimonthly: { ta: "2 மாதம்", en: "Every 2 months" },
  quarterly: { ta: "3 மாதம்", en: "Quarterly" },
  yearly: { ta: "வருடம்", en: "Yearly" },
};
