// The bill fields the phone app understands, and a cleaner that turns
// whatever Document AI or 105B returned into exactly that shape.

export const CATEGORIES = [
  "electricity",
  "mobile",
  "broadband",
  "dth",
  "ott",
  "music",
  "insurance",
  "emi",
  "credit_card",
  "gas",
  "water",
  "rent",
  "school",
  "other",
] as const;
export const CYCLES = ["monthly", "bimonthly", "quarterly", "yearly"] as const;

export type CleanBill = {
  name?: string;
  category?: (typeof CATEGORIES)[number];
  amount?: number;
  cycle?: (typeof CYCLES)[number];
  nextDue?: string;
  subscription?: boolean;
  autoRenew?: boolean;
  lateFee?: number;
  units?: number | null;
  meterReading?: number | null;
  /** a one-off receipt (restaurant, shop, fuel, medicine): spent once, never due again */
  oneTime?: boolean;
  /** when a one-off receipt was paid, YYYY-MM-DD */
  paidOn?: string;
};

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(/[^\d.]/g, "")) : NaN;
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

/** Accepts YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, DD.MM.YY. Returns YYYY-MM-DD or undefined. */
export function cleanDate(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return undefined;
}

export function cleanBill(raw: Record<string, unknown> | null | undefined): CleanBill {
  const r = raw ?? {};
  const category = CATEGORIES.includes(r.category as never) ? (r.category as CleanBill["category"]) : undefined;
  const cycle = CYCLES.includes(r.cycle as never) ? (r.cycle as CleanBill["cycle"]) : undefined;
  // Bills you receive and pay (utilities, cards, loans) are never "subscriptions",
  // even when the plan renews; streaming and music always are.
  const subscription =
    category === "ott" || category === "music" ? true : category && category !== "other" ? false : typeof r.subscription === "boolean" ? r.subscription : undefined;
  // Only an "other" purchase can be a one-off: a phone, power or card bill always comes back.
  const oneTime = (r.oneTime ?? r.one_time) === true && (!category || category === "other") && !subscription;
  return {
    oneTime: oneTime || undefined,
    paidOn: oneTime ? cleanDate(r.paidOn ?? r.receipt_date) : undefined,
    name: typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 60) : undefined,
    category,
    amount: num(r.amount),
    cycle,
    nextDue: cleanDate(r.nextDue ?? r.due_date),
    subscription,
    autoRenew: subscription ? (typeof r.autoRenew === "boolean" ? r.autoRenew : true) : false,
    lateFee: num(r.lateFee ?? r.late_fee),
    units: num(r.units) ?? null,
    meterReading: num(r.meterReading ?? r.meter_reading) ?? null,
  };
}
