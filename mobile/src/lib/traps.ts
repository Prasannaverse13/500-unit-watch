import { daysUntil, today } from "./dates";
import { forecast } from "./forecast";
import { TN_DOMESTIC, cliffPenalty } from "./tariff";
import type { Bill, BillCycle, Category, Home } from "./types";

/**
 * The trap engine. Every rule is plain arithmetic on what the family entered,
 * so it runs on the phone with no network, and every rupee figure can be
 * explained. "saving" is always money that can be kept in the next 30 days.
 */

export type TrapKind = "cliff" | "late_fee" | "unused" | "renewal" | "trial" | "price_hike" | "duplicate";
export type Severity = "high" | "medium" | "low";
type T = { ta: string; en: string };

export type Trap = {
  id: string;
  kind: TrapKind;
  billId?: string;
  severity: Severity;
  /** days until the money is lost; negative = already late */
  days: number;
  saving: number;
  /** same trap, counted over a year, when that is the honest bigger number */
  yearly?: number;
  title: T;
  action: T;
};

export const PER_YEAR: Record<BillCycle, number> = { monthly: 12, bimonthly: 6, quarterly: 4, yearly: 1 };
export const monthlyCost = (b: Pick<Bill, "amount" | "cycle">) => (b.amount * PER_YEAR[b.cycle]) / 12;

/** Typical late fees when the bill does not say. Kept low on purpose. */
const DEFAULT_LATE_FEE: Partial<Record<Category, number>> = {
  credit_card: 500,
  emi: 500,
  broadband: 100,
  mobile: 0,
};

const UNUSED_DAYS = 30;
const SOON = 5;
const SAME_JOB: Category[] = ["ott", "music"];

const rs = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export function findTraps(home: Home, now = new Date()): Trap[] {
  const traps: Trap[] = [];

  // 1. The electricity cliff: the reason this app exists.
  if (home.meter) {
    const f = forecast(home.meter, now);
    const p = f.statProbability;
    if (f.alreadyCrossed || p >= 0.3) {
      const penalty = cliffPenalty();
      const over = Math.max(0, Math.ceil(f.projected - TN_DOMESTIC.cliff));
      traps.push({
        id: "cliff",
        kind: "cliff",
        severity: f.alreadyCrossed || p >= 0.6 ? "high" : "medium",
        days: Math.round(f.daysLeft),
        saving: f.alreadyCrossed ? 0 : penalty,
        title: f.alreadyCrossed
          ? { ta: "மின் கட்டணம் 500 யூனிட்டைத் தாண்டிவிட்டது", en: "Electricity has crossed 500 units" }
          : { ta: `மின்சாரம் 500 யூனிட்டைத் தாண்டலாம் (${Math.round(p * 100)}%)`, en: `Electricity may cross 500 units (${Math.round(p * 100)}%)` },
        action: f.alreadyCrossed
          ? { ta: "அடுத்த சுழற்சிக்கு இப்போதே திட்டமிடுங்கள்.", en: "Plan the next cycle now." }
          : {
              ta: `${over} யூனிட் குறைத்தால் ${rs(penalty)} மிச்சம். தினமும் ${f.safeDailyBudget.toFixed(1)} யூனிட்டுக்குள் இருங்கள்.`,
              en: `Cut ${over} units to keep ${rs(penalty)}. Stay under ${f.safeDailyBudget.toFixed(1)} units a day.`,
            },
      });
    }
  }

  // Bills picked in onboarding have typical prices and rough dates: no alerts until the family checks them.
  const checked = home.bills.filter((b) => !b.needsReview);
  for (const b of checked) {
    const days = daysUntil(b.nextDue);

    // 2. Late fees: a bill not yet paid, due in the next few days or overdue.
    if (!b.subscription && !b.paid && days <= SOON) {
      const fee = b.lateFee ?? DEFAULT_LATE_FEE[b.category] ?? 0;
      traps.push({
        id: `late:${b.id}`,
        kind: "late_fee",
        billId: b.id,
        severity: days <= 1 ? "high" : "medium",
        days,
        saving: fee,
        title:
          days < 0
            ? { ta: `${b.name} கட்டணம் தாமதம்`, en: `${b.name} is overdue` }
            : { ta: `${b.name} கட்ட வேண்டிய நாள் நெருங்குகிறது`, en: `${b.name} is due soon` },
        action: {
          ta: fee > 0 ? `${rs(b.amount)} இன்றே கட்டினால் ${rs(fee)} தாமதக் கட்டணம் இல்லை.` : `${rs(b.amount)} இன்றே கட்டுங்கள், இணைப்பு துண்டிக்கப்படாது.`,
          en: fee > 0 ? `Pay ${rs(b.amount)} now and skip the ${rs(fee)} late fee.` : `Pay ${rs(b.amount)} now so the service is not cut.`,
        },
      });
    }

    if (b.subscription && b.autoRenew) {
      const idle = b.lastUsed ? -daysUntil(b.lastUsed) : null;
      const unused = idle !== null && idle >= UNUSED_DAYS;

      // 3. Free trial about to turn into a paid plan.
      if (b.trial && days >= 0 && days <= SOON) {
        traps.push({
          id: `trial:${b.id}`,
          kind: "trial",
          billId: b.id,
          severity: "high",
          days,
          saving: b.amount,
          yearly: b.amount * PER_YEAR[b.cycle],
          title: { ta: `${b.name} இலவச சோதனை முடிகிறது`, en: `${b.name} free trial is ending` },
          action: {
            ta: `தேவையில்லை என்றால் இப்போதே ரத்து செய்யுங்கள், இல்லையெனில் ${rs(b.amount)} எடுக்கப்படும்.`,
            en: `Cancel now if you don't need it, or ${rs(b.amount)} will be charged.`,
          },
        });
        continue;
      }

      // 4. Paying for something nobody uses.
      if (unused) {
        traps.push({
          id: `unused:${b.id}`,
          kind: "unused",
          billId: b.id,
          severity: days <= SOON ? "high" : "medium",
          days,
          saving: days <= 30 ? b.amount : monthlyCost(b),
          yearly: b.amount * PER_YEAR[b.cycle],
          title: { ta: `${b.name} ${idle} நாளாகப் பயன்படுத்தவில்லை`, en: `Nobody has used ${b.name} for ${idle} days` },
          action: {
            ta: `ரத்து செய்தால் வருடத்துக்கு ${rs(b.amount * PER_YEAR[b.cycle])} மிச்சம்.`,
            en: `Cancel it and keep ${rs(b.amount * PER_YEAR[b.cycle])} a year.`,
          },
        });
        continue;
      }

      // 5. Auto-renewal coming up: a reminder, not an accusation.
      if (days >= 0 && days <= SOON) {
        traps.push({
          id: `renew:${b.id}`,
          kind: "renewal",
          billId: b.id,
          severity: "low",
          days,
          saving: 0,
          title: { ta: `${b.name} தானாகப் புதுப்பிக்கப்படும்`, en: `${b.name} renews on its own` },
          action: {
            ta: `${rs(b.amount)} எடுக்கப்படும். இன்னும் தேவையா என்று பாருங்கள்.`,
            en: `${rs(b.amount)} will be charged. Check you still need it.`,
          },
        });
      }
    }

    // 6. Price increase since the last payment.
    const last = b.history.at(-1);
    if (last && last.amount > 0 && b.amount > last.amount * 1.1 && b.category !== "electricity") {
      const diff = b.amount - last.amount;
      traps.push({
        id: `hike:${b.id}`,
        kind: "price_hike",
        billId: b.id,
        severity: "medium",
        days: Math.max(days, 0),
        saving: (diff * PER_YEAR[b.cycle]) / 12,
        yearly: diff * PER_YEAR[b.cycle],
        title: { ta: `${b.name} விலை ${rs(diff)} உயர்ந்துள்ளது`, en: `${b.name} went up by ${rs(diff)}` },
        action: {
          ta: "குறைந்த திட்டம் அல்லது வேறு நிறுவனத்தைப் பாருங்கள்.",
          en: "Ask for a cheaper plan or compare other providers.",
        },
      });
    }
  }

  // 7. Two or more subscriptions doing the same job.
  // Apps already flagged as unused or ending a trial are not counted again here.
  const flagged = new Set(traps.filter((x) => x.kind === "unused" || x.kind === "trial").map((x) => x.billId));
  for (const cat of SAME_JOB) {
    const same = checked.filter((b) => b.subscription && b.category === cat && !flagged.has(b.id));
    if (same.length >= 2) {
      const cheapest = same.reduce((a, b) => (monthlyCost(a) <= monthlyCost(b) ? a : b));
      const names = same.map((b) => b.name).join(", ");
      traps.push({
        id: `dup:${cat}`,
        kind: "duplicate",
        severity: "low",
        days: 30,
        saving: monthlyCost(cheapest),
        yearly: monthlyCost(cheapest) * 12,
        title:
          cat === "ott"
            ? { ta: `${same.length} வீடியோ ஆப்களுக்குப் பணம் கட்டுகிறீர்கள்`, en: `You pay for ${same.length} video apps` }
            : { ta: `${same.length} இசை ஆப்களுக்குப் பணம் கட்டுகிறீர்கள்`, en: `You pay for ${same.length} music apps` },
        action: {
          ta: `${names}. ஒன்றை நிறுத்தினால் வருடத்துக்கு ${rs(monthlyCost(cheapest) * 12)} மிச்சம்.`,
          en: `${names}. Drop one and keep ${rs(monthlyCost(cheapest) * 12)} a year.`,
        },
      });
    }
  }

  const rank: Record<Severity, number> = { high: 0, medium: 1, low: 2 };
  return traps.sort((a, b) => rank[a.severity] - rank[b.severity] || a.days - b.days);
}

export const totalAtRisk = (traps: Trap[]) => traps.reduce((s, t) => s + t.saving, 0);

/**
 * Traps the family still needs to see: not snoozed, and not marked done in
 * the last 25 days (so next month's late fee or renewal shows up again).
 */
export function activeTraps(home: Home, now = new Date()) {
  const t = today(now);
  return findTraps(home, now).filter((x) => {
    const st = home.trapState?.[x.id];
    if (!st) return true;
    if (st.status === "snoozed") return !!st.until && st.until <= t;
    return daysUntil(st.at, t) < -25;
  });
}

export const savedTotal = (home: Home) => home.wins.reduce((s, w) => s + w.amount, 0);
