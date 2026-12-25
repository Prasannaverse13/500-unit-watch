import { forecast, type Cycle } from "@/lib/forecast";
import { errorResponse, sarvam } from "@/lib/sarvam";
import { TN_DOMESTIC, cliffPenalty } from "@/lib/tariff";

// Sarvam 105B: a 3-step appliance plan, in Tamil and English, sized to the
// exact number of units the household has to save.
export const maxDuration = 60;

const planSchema = {
  type: "object",
  additionalProperties: false,
  required: ["alert_ta", "alert_en", "steps"],
  properties: {
    alert_ta: { type: "string", description: "Two short spoken Tamil sentences for an elderly parent, addressing them warmly (e.g. அம்மா). State units used, days left, and the one most important action." },
    alert_en: { type: "string", description: "The same alert in simple English." },
    steps: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["appliance", "action_ta", "action_en", "units_saved"],
        properties: {
          appliance: { type: "string", description: "One of: ac, geyser, pump, fridge, iron, washing_machine, fan, lights, tv, other" },
          action_ta: { type: "string", description: "One concrete daily change in Tamil, with minutes or settings." },
          action_en: { type: "string", description: "The same change in English." },
          units_saved: { type: "number", description: "Estimated units (kWh) saved over the remaining days of the cycle." },
        },
      },
    },
  },
};

const SYSTEM = `You are "500-Unit Watch", a practical electricity-saving helper for Tamil Nadu families.
Rules:
- Use typical Indian appliance draws: 1.5-ton AC ≈ 1.3 kWh per hour (at 24-26°C), 15 L geyser ≈ 2 kWh per hour of heating, 1 HP motor pump ≈ 0.75 kWh per hour, iron ≈ 1 kWh per hour, ceiling fan ≈ 0.07 kWh per hour, washing machine ≈ 0.5 kWh per load.
- Each step's units_saved = daily saving × days left. Be honest; never promise more than the change saves.
- Prefer changes to appliances the family said they own. Never suggest switching off the fridge.
- Tamil must be natural spoken Tamil (Tamil script), not a word-by-word translation. Use digits for numbers.
- Respond only with JSON that matches the schema.`;

export async function POST(req: Request) {
  try {
    const { cycle, appliances = [], probability } = (await req.json()) as {
      cycle: Cycle;
      appliances?: string[];
      probability?: number | null;
    };
    const f = forecast(cycle);
    const mustSave = Math.max(0, Math.ceil(f.projected - TN_DOMESTIC.cliff));

    const user = JSON.stringify({
      units_used: f.used,
      days_left: f.daysLeft,
      daily_pace: f.pace,
      projected_units_at_cycle_end: f.projected,
      limit: TN_DOMESTIC.cliff,
      units_to_save_to_stay_under: mustSave,
      safe_units_per_day_from_now: f.safeDailyBudget,
      chance_of_crossing: probability ?? f.statProbability,
      extra_cost_if_crossed_rupees: cliffPenalty(),
      appliances_owned: appliances.length ? appliances : ["fan", "lights", "fridge", "tv"],
    });

    const res = await sarvam().chat.completionsV2({
      model: "sarvam-105b",
      reasoning_effort: "low",
      temperature: 0.3,
      max_tokens: 1400,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: user },
      ],
      response_format: { type: "json_schema", json_schema: { name: "saving_plan", schema: planSchema, strict: true } },
    });

    const content = res.choices?.[0]?.message?.content ?? "";
    const plan = parseJson(content);
    if (!plan) return Response.json({ error: "The plan came back in an unexpected format." }, { status: 502 });
    return Response.json({ plan, mustSave });
  } catch (e) {
    return errorResponse(e);
  }
}

function parseJson(s: string) {
  try {
    return JSON.parse(s);
  } catch {
    const m = s.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]);
    } catch {
      return null;
    }
  }
}
