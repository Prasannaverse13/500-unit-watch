import { forecast, type Cycle } from "@/lib/forecast";
import { toLang, translateText } from "@/lib/lang";
import { chatNoReasoning, errorResponse } from "@/lib/sarvam";
import { TN_DOMESTIC, cliffPenalty } from "@/lib/tariff";

// Sarvam 105B: a 3-step appliance plan, in Tamil and English, sized to the
// exact number of units the household has to save. For the other 9 languages,
// Sarvam Translate turns the English into `alert_local` / `action_local`.
export const maxDuration = 60;

const SYSTEM = `You are "500-Unit Watch", a practical electricity-saving helper for Tamil Nadu families.
Rules:
- Use typical Indian appliance draws: 1.5-ton AC ≈ 1.3 kWh per hour (at 24-26°C), 15 L geyser ≈ 2 kWh per hour of heating, 1 HP motor pump ≈ 0.75 kWh per hour, iron ≈ 1 kWh per hour, ceiling fan ≈ 0.07 kWh per hour, washing machine ≈ 0.5 kWh per load.
- Each step's units_saved = daily saving × days left. Be honest; never promise more than the change saves.
- Prefer changes to appliances the family said they own. Never suggest switching off the fridge.
- Tamil must be natural spoken Tamil (Tamil script), not a word-by-word translation. Use digits for numbers.
- alert_ta: two short spoken Tamil sentences for an elderly parent, addressed warmly (e.g. அம்மா): units used, days left, the one most important action. alert_en: the same in simple English.
- Exactly 3 steps. appliance is one of: ac, geyser, pump, fridge, iron, washing_machine, fan, lights, tv, other. action_ta / action_en: one concrete daily change with minutes or settings.
- Reply with ONLY this JSON object, no markdown, no extra text:
{"alert_ta": string, "alert_en": string, "steps": [{"appliance": string, "action_ta": string, "action_en": string, "units_saved": number}, ...3 items]}`;

export async function POST(req: Request) {
  try {
    const { cycle, appliances = [], probability, lang: rawLang } = (await req.json()) as {
      cycle: Cycle;
      appliances?: string[];
      probability?: number | null;
      lang?: string;
    };
    const lang = toLang(rawLang, "ta");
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

    // Tested live on 2026-12-25:
    // - strict json_schema output was "..." placeholders;
    // - with reasoning on, this prompt used the whole token budget thinking
    //   and returned no content.
    // So: reasoning off, JSON asked for in the prompt, validated, one retry.
    let plan: Plan | null = null;
    for (let attempt = 0; attempt < 2 && !plan; attempt++) {
      const content = await chatNoReasoning({
        temperature: 0.3,
        max_tokens: 1500,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: user },
        ],
      });
      plan = validPlan(parseJson(content));
    }
    if (!plan) return Response.json({ error: "The plan came back in an unexpected format." }, { status: 502 });

    // The model overestimates savings (live test: 257 units "saved" out of
    // ~160 still to be used). Cap the total at 40% of the remaining usage,
    // scaling every step down by the same factor.
    const remaining = Math.max(0, f.projected - f.used);
    const total = plan.steps.reduce((a, s) => a + s.units_saved, 0);
    const scale = total > remaining * 0.4 && total > 0 ? (remaining * 0.4) / total : 1;
    plan.steps = plan.steps.map((s) => ({ ...s, units_saved: Math.round(s.units_saved * scale * 10) / 10 }));

    if (lang !== "ta" && lang !== "en") {
      const [alert, ...actions] = await Promise.all([plan.alert_en, ...plan.steps.map((s) => s.action_en)].map((t) => translateText(t, lang).catch(() => t)));
      plan.alert_local = alert;
      plan.steps = plan.steps.map((s, i) => ({ ...s, action_local: actions[i] }));
    }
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

type Plan = {
  alert_ta: string;
  alert_en: string;
  alert_local?: string;
  steps: { appliance: string; action_ta: string; action_en: string; action_local?: string; units_saved: number }[];
};

const filled = (v: unknown) => typeof v === "string" && v.trim().length > 3 && !/^\.+$/.test(v.trim());

function validPlan(p: unknown): Plan | null {
  const o = p as Plan | null;
  if (!o || !filled(o.alert_ta) || !filled(o.alert_en) || !Array.isArray(o.steps) || o.steps.length < 1) return null;
  const steps = o.steps
    .filter((st) => st && filled(st.action_ta) && filled(st.action_en))
    .slice(0, 3)
    .map((st) => ({ ...st, appliance: String(st.appliance ?? "other"), units_saved: Math.max(0, Number(st.units_saved) || 0) }));
  return steps.length ? { alert_ta: o.alert_ta, alert_en: o.alert_en, steps } : null;
}
