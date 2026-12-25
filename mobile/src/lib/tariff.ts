// Tamil Nadu LT-IA domestic tariff, bimonthly (2-month) billing cycle.
// Rates are the amounts the consumer pays after the government subsidy.
// Source: TNPDCL provisional tariff subsidy for FY 2025-26, as tabulated at
// https://www.electrical4u.net/calculator/tneb-bill-calculator-tneb-reading-calculator/
// and https://tnebbillcalculator.info/. Verify against the latest TNERC order
// (https://tnerc.tn.gov.in) before relying on it: rates can be revised each July.

export type Slab = { upTo: number; rate: number };

export type TariffConfig = {
  id: string;
  name: string;
  cycleDays: number;
  cliff: number; // units in one cycle above which the costlier schedule applies
  atOrBelowCliff: Slab[];
  aboveCliff: Slab[];
  source: string;
};

export const TN_DOMESTIC: TariffConfig = {
  id: "tn-lt-ia",
  name: "Tamil Nadu · Domestic (LT-IA)",
  cycleDays: 60,
  cliff: 500,
  atOrBelowCliff: [
    { upTo: 100, rate: 0 },
    { upTo: 200, rate: 2.35 },
    { upTo: 400, rate: 4.7 },
    { upTo: 500, rate: 6.3 },
  ],
  aboveCliff: [
    { upTo: 100, rate: 0 },
    { upTo: 400, rate: 4.7 },
    { upTo: 500, rate: 6.3 },
    { upTo: 600, rate: 8.4 },
    { upTo: 800, rate: 9.45 },
    { upTo: 1000, rate: 10.5 },
    { upTo: Infinity, rate: 11.55 },
  ],
  source: "TNPDCL FY 2025-26 domestic rates (after subsidy)",
};

export type BillLine = { from: number; to: number; units: number; rate: number; amount: number };

export function computeBill(units: number, t: TariffConfig = TN_DOMESTIC) {
  const u = Math.max(0, Math.round(units));
  const slabs = u <= t.cliff ? t.atOrBelowCliff : t.aboveCliff;
  const lines: BillLine[] = [];
  let prev = 0;
  let total = 0;
  for (const s of slabs) {
    if (u <= prev) break;
    const top = Math.min(u, s.upTo);
    const n = top - prev;
    const amount = round2(n * s.rate);
    lines.push({ from: prev + 1, to: top, units: n, rate: s.rate, amount });
    total += amount;
    prev = s.upTo;
  }
  return { units: u, total: round2(total), lines, schedule: u <= t.cliff ? "below" : "above" } as const;
}

/** Extra money paid for crossing the cliff by one unit. */
export function cliffPenalty(t: TariffConfig = TN_DOMESTIC) {
  return round2(computeBill(t.cliff + 1, t).total - computeBill(t.cliff, t).total);
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
