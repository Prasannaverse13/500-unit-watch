import { TN_DOMESTIC, TariffConfig, computeBill } from "./tariff";

export type Reading = { date: string; value: number; source: "photo" | "voice" | "typed" };

export type Cycle = {
  startDate: string; // the date the last bill reading was taken
  startReading: number; // meter value on that date
  readings: Reading[];
};

const DAY = 86_400_000;

export function daysBetween(a: string, b: string) {
  return Math.max(0, (new Date(b).getTime() - new Date(a).getTime()) / DAY);
}

export function forecast(cycle: Cycle, now = new Date(), t: TariffConfig = TN_DOMESTIC) {
  const sorted = [...cycle.readings].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted.at(-1);
  const latestValue = latest?.value ?? cycle.startReading;
  const latestDate = latest?.date ?? cycle.startDate;

  const used = Math.max(0, latestValue - cycle.startReading);
  const elapsed = Math.max(daysBetween(cycle.startDate, latestDate), 0.5);
  const cycleEnd = new Date(new Date(cycle.startDate).getTime() + t.cycleDays * DAY);
  const daysLeft = Math.max(0, (cycleEnd.getTime() - Math.max(now.getTime(), new Date(latestDate).getTime())) / DAY);

  // Daily pace: blend the whole-cycle average with the most recent stretch,
  // so a new AC or a heatwave shows up quickly without one noisy day dominating.
  const overallPace = used / elapsed;
  const points = [{ date: cycle.startDate, value: cycle.startReading }, ...sorted];
  const daily: number[] = [];
  for (let i = 1; i < points.length; i++) {
    const d = daysBetween(points[i - 1].date, points[i].date);
    if (d >= 0.5) daily.push((points[i].value - points[i - 1].value) / d);
  }
  const recentPace = daily.length ? daily.at(-1)! : overallPace;
  const pace = daily.length >= 2 ? 0.6 * recentPace + 0.4 * overallPace : overallPace;

  const projected = used + pace * daysLeft;

  // Spread of the projection. Coefficient of variation from the user's own
  // readings when there are enough, otherwise a conservative household default.
  const mean = daily.length ? daily.reduce((s, x) => s + x, 0) / daily.length : pace;
  const cv =
    daily.length >= 3
      ? Math.min(0.8, Math.sqrt(daily.reduce((s, x) => s + (x - mean) ** 2, 0) / (daily.length - 1)) / Math.max(mean, 0.1))
      : 0.3;
  const sigma = Math.max(4, pace * cv * Math.sqrt(Math.max(daysLeft, 1)) + 0.05 * pace * daysLeft);
  const statProbability = daysLeft <= 0 ? (used > t.cliff ? 1 : 0) : 1 - normalCdf((t.cliff + 0.5 - projected) / sigma);

  const headroom = t.cliff - used;
  const safeDailyBudget = daysLeft > 0 ? Math.max(0, headroom / daysLeft) : 0;

  return {
    used: round1(used),
    pace: round1(pace),
    projected: Math.round(projected),
    daysElapsed: Math.round(elapsed),
    daysLeft: Math.round(daysLeft),
    cycleEnd: cycleEnd.toISOString().slice(0, 10),
    headroom: round1(headroom),
    safeDailyBudget: round1(safeDailyBudget),
    statProbability: clamp01(statProbability),
    projectedBill: computeBill(projected, t),
    cliffBill: computeBill(Math.min(projected, t.cliff), t),
    alreadyCrossed: used > t.cliff,
    readingsCount: sorted.length,
  };
}

export type Forecast = ReturnType<typeof forecast>;

// Abramowitz–Stegun approximation of the standard normal CDF.
function normalCdf(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const round1 = (n: number) => Math.round(n * 10) / 10;
