export type Lang = "ta" | "en";

const dict = {
  brand: { ta: "500 யூனிட் காவல்", en: "500-Unit Watch" },
  tagline: {
    ta: "500 யூனிட்டைத் தாண்டினால், ஒரே ஒரு யூனிட்டுக்கு ₹{penalty} கூடுதல். நாங்கள் முன்பே சொல்வோம்.",
    en: "Cross 500 units and one extra unit costs ₹{penalty} more. We warn you before it happens.",
  },
  setupTitle: { ta: "உங்கள் கடைசி மின் கட்டணம்", en: "Your last electricity bill" },
  setupHint: {
    ta: "கடைசியாக மீட்டர் ரீடிங் எடுத்த தேதியும் அந்த ரீடிங்கும் பில்லில் இருக்கும்.",
    en: "The bill shows the date the meter was last read and that reading.",
  },
  startDate: { ta: "ரீடிங் எடுத்த தேதி", en: "Date of reading" },
  startReading: { ta: "அன்றைய மீட்டர் ரீடிங் (kWh)", en: "Meter reading that day (kWh)" },
  appliances: { ta: "வீட்டில் உள்ளவை", en: "What runs at home" },
  start: { ta: "கண்காணிக்கத் தொடங்கு", en: "Start watching" },
  sample: { ta: "மாதிரி வீட்டைப் பார்க்க", en: "Try a sample home" },
  usedLabel: { ta: "இந்த சுழற்சியில் பயன்படுத்தியது", en: "Used this cycle" },
  dayOf: { ta: "நாள் {d} / 60", en: "Day {d} of 60" },
  units: { ta: "யூனிட்", en: "units" },
  chance: { ta: "500-ஐத் தாண்டும் வாய்ப்பு", en: "Chance of crossing 500" },
  statementHigh: {
    ta: "இதே வேகத்தில் 500-ஐத் தாண்டுவீர்கள். அப்படியானால் இந்த பில்லில் ₹{penalty} கூடுதல்.",
    en: "At this pace you will cross 500. That is ₹{penalty} more on this bill.",
  },
  statementMid: {
    ta: "நீங்கள் எல்லைக்கு அருகில் இருக்கிறீர்கள். சிறிய மாற்றங்கள் போதும்.",
    en: "You are close to the line. Small changes are enough.",
  },
  statementLow: {
    ta: "நிம்மதி. இதே வேகத்தில் 500-க்குக் கீழே இருப்பீர்கள்.",
    en: "Relax. At this pace you will stay under 500.",
  },
  crossed: {
    ta: "இந்த சுழற்சியில் 500 யூனிட் ஏற்கனவே தாண்டிவிட்டது. அடுத்த சுழற்சிக்குத் திட்டமிடுவோம்.",
    en: "This cycle has already crossed 500 units. Let's plan the next one.",
  },
  listen: { ta: "தமிழில் கேளுங்கள்", en: "Listen in Tamil" },
  listenEn: { ta: "ஆங்கிலத்தில் கேளுங்கள்", en: "Listen in English" },
  pace: { ta: "தினசரி வேகம்", en: "Daily pace" },
  safeBudget: { ta: "பாதுகாப்பான அளவு / நாள்", en: "Safe per day" },
  daysLeft: { ta: "மீதமுள்ள நாட்கள்", en: "Days left" },
  projectedBill: { ta: "எதிர்பார்க்கும் பில்", en: "Projected bill" },
  projected: { ta: "சுழற்சி முடிவில்", en: "At cycle end" },
  addReading: { ta: "புதிய ரீடிங்", en: "Add a reading" },
  photo: { ta: "மீட்டரைப் படம் எடு", en: "Photo of the meter" },
  photoHint: { ta: "டிஸ்ப்ளேவை நேராக, அருகில் எடுக்கவும்", en: "Straight on, close to the display" },
  say: { ta: "எண்ணைச் சொல்லுங்கள்", en: "Say the number" },
  sayHint: { ta: "மீட்டரில் உள்ள எண்ணைத் தமிழில் சொல்லுங்கள்", en: "Read the meter aloud, in Tamil" },
  type: { ta: "தட்டச்சு செய்", en: "Type it" },
  save: { ta: "சேமி", en: "Save" },
  cancel: { ta: "ரத்து", en: "Cancel" },
  reading: { ta: "ரீடிங்", en: "Reading" },
  readingPhoto: { ta: "படத்தைப் படிக்கிறது…", en: "Reading the photo…" },
  listening: { ta: "கேட்கிறது… முடிந்ததும் தட்டவும்", en: "Listening… tap when done" },
  confirmReading: { ta: "இந்த எண் சரியா?", en: "Is this number right?" },
  plan: { ta: "500-க்குக் கீழே இருக்க 3 படிகள்", en: "3 steps to stay under 500" },
  planSave: { ta: "சேமிக்க வேண்டியது: {n} யூனிட்", en: "Units to save: {n}" },
  planNone: { ta: "சேமிக்க வேண்டிய அவசியம் இல்லை. இதே வேகம் போதும்.", en: "Nothing to save. Keep this pace." },
  makePlan: { ta: "திட்டம் தயாரி", en: "Make my plan" },
  ask: { ta: "கேள்வி கேளுங்கள்", en: "Ask a question" },
  askHint: { ta: "உதா: “AC எவ்வளவு நேரம் ஓட்டலாம்?”", en: "e.g. “How long can I run the AC?”" },
  history: { ta: "ரீடிங் வரலாறு", en: "Reading history" },
  billStart: { ta: "கடைசி பில்", en: "Last bill" },
  reset: { ta: "புதிய சுழற்சி", en: "New cycle" },
  demo: {
    ta: "டெமோ முறை: Sarvam API key இல்லை. கணக்கீடுகள் உள்ளூரிலேயே.",
    en: "Demo mode: no Sarvam API key, so estimates are computed on this device.",
  },
  prism: { ta: "Sarvam Prism மதிப்பீடு", en: "Sarvam Prism estimate" },
  local: { ta: "உள்ளூர் மதிப்பீடு", en: "On-device estimate" },
  limitTag: { ta: "500 · ₹{penalty} படி", en: "500 · ₹{penalty} cliff" },
  source: { ta: "கட்டண விகிதம்", en: "Tariff rates" },
  errorGeneric: { ta: "ஏதோ தவறு. மீண்டும் முயலவும்.", en: "Something went wrong. Please try again." },
  thinking: { ta: "யோசிக்கிறது…", en: "Thinking…" },
} as const;

export type Key = keyof typeof dict;

export function t(lang: Lang, key: Key, vars: Record<string, string | number> = {}) {
  let s: string = dict[key][lang];
  for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

export const APPLIANCES: { id: string; ta: string; en: string }[] = [
  { id: "ac", ta: "ஏசி", en: "AC" },
  { id: "geyser", ta: "கீசர்", en: "Geyser" },
  { id: "pump", ta: "மோட்டார் பம்ப்", en: "Water pump" },
  { id: "fridge", ta: "ஃப்ரிட்ஜ்", en: "Fridge" },
  { id: "washing_machine", ta: "வாஷிங் மெஷின்", en: "Washing machine" },
  { id: "iron", ta: "இஸ்திரி", en: "Iron box" },
  { id: "tv", ta: "டிவி", en: "TV" },
  { id: "fan", ta: "மின்விசிறி", en: "Fans" },
];
