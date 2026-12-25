// Sanity checks for the tariff engine and forecast. Run: npx tsx scripts/check-tariff.ts
import assert from "node:assert/strict";
import { computeBill, cliffPenalty } from "../src/lib/tariff";
import { forecast } from "../src/lib/forecast";

assert.equal(computeBill(263).total, 531.1); // worked example from the published table
assert.equal(computeBill(500).total, 1805);
assert.equal(computeBill(501).total, 2048.4);
assert.equal(computeBill(1846).total, 16641.3); // worked example from the published table
assert.equal(cliffPenalty(), 243.4);

const start = new Date("2026-11-01");
const at = (d: number) => new Date(start.getTime() + d * 86_400_000).toISOString();
const f = forecast(
  { startDate: "2026-11-01", startReading: 1000, readings: [{ date: at(20), value: 1200, source: "typed" }, { date: at(30), value: 1330, source: "typed" }] },
  new Date(at(30)),
);
assert.equal(f.used, 330);
assert.equal(f.daysLeft, 30);
assert.ok(f.projected > 500 && f.statProbability > 0.5, JSON.stringify(f));
console.log("500 →", computeBill(500).total, "| 501 →", computeBill(501).total, "| cliff ₹", cliffPenalty());
console.log("forecast:", { used: f.used, pace: f.pace, projected: f.projected, p: f.statProbability.toFixed(2) });
console.log("all checks passed");
