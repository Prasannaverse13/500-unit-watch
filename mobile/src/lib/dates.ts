const DAY = 86_400_000;

/** Local calendar date as YYYY-MM-DD. */
export function today(d = new Date()) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + n);
  return today(d);
}

/** Whole days from today to `date`; negative when it is in the past. */
export function daysUntil(date: string, from = today()) {
  const a = new Date(`${from}T00:00:00`).getTime();
  const b = new Date(`${date}T00:00:00`).getTime();
  return Math.round((b - a) / DAY);
}

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_TA = ["ஜன", "பிப்", "மார்", "ஏப்", "மே", "ஜூன்", "ஜூலை", "ஆக", "செப்", "அக்", "நவ", "டிச"];

export function shortDate(date: string, lang: "ta" | "en") {
  const d = new Date(`${date}T00:00:00`);
  const m = (lang === "ta" ? MONTHS_TA : MONTHS_EN)[d.getMonth()];
  return `${d.getDate()} ${m}`;
}

/** "in 3 days", "today", "2 days late" */
export function relDays(n: number, lang: "ta" | "en") {
  if (lang === "ta") {
    if (n === 0) return "இன்று";
    if (n === 1) return "நாளை";
    if (n > 1) return `${n} நாளில்`;
    return `${-n} நாள் தாமதம்`;
  }
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n > 1) return `in ${n} days`;
  return `${-n} day${n === -1 ? "" : "s"} late`;
}
