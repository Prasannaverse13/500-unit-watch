import type { Forecast } from "./forecast";

export type PlanStep = { appliance: string; action_ta: string; action_en: string; units_saved: number };
export type Plan = { alert_ta: string; alert_en: string; steps: PlanStep[] };

// Used when the Sarvam key is missing or the call fails, so the app still
// works offline. Savings use the same appliance draws the 105B prompt uses.
const RECIPES: Record<string, (days: number) => PlanStep> = {
  ac: (d) => ({ appliance: "ac", action_ta: "ஏசியை 26°C-இல் வைத்து, தினமும் 1 மணி நேரம் குறைவாக ஓட்டுங்கள்.", action_en: "Set the AC to 26°C and run it 1 hour less each day.", units_saved: Math.round(1.3 * d) }),
  geyser: (d) => ({ appliance: "geyser", action_ta: "கீசரை 15 நிமிடம் முன்பே அணைத்துவிடுங்கள்.", action_en: "Switch the geyser off 15 minutes earlier.", units_saved: Math.round(0.5 * d) }),
  pump: (d) => ({ appliance: "pump", action_ta: "தொட்டி நிரம்பியதும் மோட்டாரை உடனே அணைக்கவும்; தினமும் 20 நிமிடம் குறைக்கவும்.", action_en: "Stop the motor as soon as the tank is full; 20 minutes less a day.", units_saved: Math.round(0.25 * d) }),
  iron: (d) => ({ appliance: "iron", action_ta: "வாரம் ஒருமுறை மொத்தமாக இஸ்திரி செய்யுங்கள்.", action_en: "Iron clothes in one batch once a week.", units_saved: Math.round(0.15 * d) }),
  washing_machine: (d) => ({ appliance: "washing_machine", action_ta: "முழு லோட் மட்டும் துவைக்கவும்; வாரம் 2 லோட் குறைக்கவும்.", action_en: "Wash only full loads; 2 fewer loads a week.", units_saved: Math.round(0.14 * d) }),
  tv: (d) => ({ appliance: "tv", action_ta: "யாரும் பார்க்காதபோது டிவியை சுவிட்சிலேயே அணைக்கவும்.", action_en: "Switch the TV off at the wall when no one is watching.", units_saved: Math.round(0.1 * d) }),
  fan: (d) => ({ appliance: "fan", action_ta: "அறையில் யாரும் இல்லாதபோது விசிறியை அணைக்கவும்.", action_en: "Turn fans off in empty rooms.", units_saved: Math.round(0.14 * d) }),
  lights: (d) => ({ appliance: "lights", action_ta: "பழைய குழல் விளக்குகளை LED-ஆக மாற்றுங்கள்.", action_en: "Swap old tube lights for LEDs.", units_saved: Math.round(0.1 * d) }),
};

export function offlinePlan(f: Forecast, appliances: string[]): Plan {
  const order = ["ac", "geyser", "pump", "washing_machine", "iron", "tv", "fan", "lights"];
  const owned = order.filter((a) => appliances.includes(a));
  const picks = [...owned, ...order.filter((a) => !owned.includes(a))].slice(0, 3);
  const steps = picks.map((a) => RECIPES[a](Math.max(f.daysLeft, 1)));
  const top = steps[0];
  return {
    steps,
    alert_ta: `அம்மா, இதுவரை ${Math.round(f.used)} யூனிட் ஆகிவிட்டது, இன்னும் ${f.daysLeft} நாட்கள் உள்ளன. ${top.action_ta}`,
    alert_en: `You have used ${Math.round(f.used)} units with ${f.daysLeft} days left. ${top.action_en}`,
  };
}
