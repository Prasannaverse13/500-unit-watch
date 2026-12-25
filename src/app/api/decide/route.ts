import { forecast, type Cycle } from "@/lib/forecast";
import { errorResponse, sarvam } from "@/lib/sarvam";
import { TN_DOMESTIC, cliffPenalty } from "@/lib/tariff";

// Sarvam Prism (Decisions API): a calibrated probability that this household
// crosses the 500-unit line before the cycle ends, plus how urgently to act.
export async function POST(req: Request) {
  try {
    const { cycle, household } = (await req.json()) as { cycle: Cycle; household?: string };
    const f = forecast(cycle);
    const month = new Date().toLocaleString("en-IN", { month: "long" });

    const state = {
      tariff_rule: `Tamil Nadu domestic bimonthly billing. At or under ${TN_DOMESTIC.cliff} units in the 60-day cycle the cheaper schedule applies; even one unit above ${TN_DOMESTIC.cliff} moves the whole bill to the costlier schedule and adds about Rs ${cliffPenalty()}.`,
      cycle: {
        started: cycle.startDate,
        ends: f.cycleEnd,
        days_elapsed: f.daysElapsed,
        days_left: f.daysLeft,
      },
      meter_readings: [
        { date: cycle.startDate, kwh: cycle.startReading, note: "last bill reading" },
        ...cycle.readings.map((r) => ({ date: r.date.slice(0, 10), kwh: r.value })),
      ],
      units_used_so_far: f.used,
      recent_daily_pace_units: f.pace,
      straight_line_projection_at_cycle_end: f.projected,
      units_left_before_limit: f.headroom,
      current_month_in_chennai: month,
      household_notes: household || "not given",
    };

    const res = await sarvam().decisions.create({
      model: "sarvam-prism",
      state,
      questions: {
        cross: {
          type: "noul",
          instructions: `Will this household's total consumption for the cycle end above ${TN_DOMESTIC.cliff} units if they keep living as they are now? Consider the pace, the days left, and seasonal weather (summer AC use rises; monsoon and winter fall).`,
          criteria: {
            true: `Total units at cycle end will be more than ${TN_DOMESTIC.cliff}`,
            false: `Total units at cycle end will be ${TN_DOMESTIC.cliff} or less`,
          },
        },
        urgency: {
          type: "choice",
          instructions: "How urgently should the family change their electricity use this week?",
          criteria: {
            relax: "Comfortably under the limit; no change needed",
            watch: "Close to the limit; small changes and another reading soon",
            act_now: "Likely to cross; cut heavy appliances (AC, geyser, motor pump, iron) starting today",
          },
        },
      },
    });

    const cross = res.answers.cross as { noul?: number };
    const urgency = res.answers.urgency as { choice?: string; probabilities?: Record<string, number> };
    return Response.json({
      probability: cross.noul ?? null,
      urgency: urgency.choice ?? null,
      urgencyProbabilities: urgency.probabilities ?? null,
      model: res.model,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
