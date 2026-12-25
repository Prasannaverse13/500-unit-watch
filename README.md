# 500-Unit Watch · 500 யூனிட் காவல்

**Stay under Tamil Nadu's 500-unit electricity line before it costs you.**

Tamil Nadu bills homes every two months. At or under 500 units, the cheaper schedule applies. Go one unit over and the whole bill moves to the costlier schedule:

| Units in the cycle | Bill (after subsidy) |
|---|---|
| 500 | ₹1,805.00 |
| 501 | ₹2,048.40 |

That one unit costs **₹243.40**. Most families find out only when the bill arrives. 500-Unit Watch warns them weeks earlier, in Tamil, out loud.

Built for the **Sarvam Year-End Hackathon** · Track: **Save More Money**.

## What it does

1. **Snap the meter.** Photograph the meter display or the bill. Sarvam Vision (Document AI) reads the kWh value. You can also say the number aloud in Tamil (Saaras) or type it.
2. **See where you stand.** The 500 grid shows 50 dots, one per 10 units: solid for used, ring for projected, yellow for projected units past the line.
3. **Know the risk.** Sarvam Prism returns a calibrated probability that you cross 500 this cycle, and how urgently to act.
4. **Hear it in Tamil.** Bulbul speaks the alert in a warm Tamil voice, made for an Amma or Appa who won't read a chart.
5. **Get a plan.** Sarvam 105B writes 3 concrete changes for the appliances you own, in Tamil and English, sized to the exact number of units you need to save.
6. **Ask anything by voice.** For example: "AC எவ்வளவு நேரம் ஓட்டலாம்?" ("How long can I run the AC?"). Saaras transcribes the question, 105B answers it and Bulbul reads the answer aloud.

## Sarvam products used

| Product | Where | File |
|---|---|---|
| **Document AI (Sarvam Vision)** | Reads the kWh value from a meter or bill photo (`docAi.extract` with a JSON schema) | `src/app/api/read-meter/route.ts` |
| **Sarvam Prism (Decisions API)** | Probability of crossing 500 and urgency (`decisions.create`, `noul` + `choice`) | `src/app/api/decide/route.ts` |
| **Sarvam 105B** | Bilingual saving plan (structured JSON) and voice Q&A answers (`chat.completionsV2`) | `src/app/api/plan/route.ts`, `src/app/api/listen/route.ts` |
| **Bulbul v4** | Tamil and English voice alerts (`textToSpeech.convert`, `bulbul:v4-flash`) | `src/app/api/speak/route.ts` |
| **Saaras v4** | Spoken meter readings and voice questions (`speechToText.transcribe`) | `src/app/api/listen/route.ts` |

The API key stays on the server: the browser only talks to the routes in `src/app/api`.

## Run it

```bash
npm install
cp .env.example .env.local   # paste your key from https://indus.sarvam.ai/key-management
npm run dev                  # http://localhost:3000
```

- Open `http://localhost:3000/?sample` to load a sample household, and add `&lang=ta` for Tamil.
- Without a key the app runs in **demo mode**: the probability comes from an on-device statistical model, the plan from built-in appliance recipes, and the voice from the browser's speech synthesis.
- `npm run check` verifies the tariff math against the published worked examples.

## How the forecast works

- **Used** = latest meter reading − the reading on the last bill.
- **Pace** = 60% of the most recent stretch between readings + 40% of the whole-cycle average, so a new AC or a heatwave shows up fast.
- **Projection** = used + pace × days left in the 60-day cycle.
- **On-device probability** (fallback) comes from a normal model whose spread is taken from your own reading-to-reading variation.
- **Prism** gets the same facts plus the month (summer vs monsoon) and returns its own calibrated probability, which the app shows when available.

## Tariff source and caveat

The rates in `src/lib/tariff.ts` are the TNPDCL FY 2025-26 domestic (LT-IA) rates after subsidy, as published by bill-calculator sites. They are kept in one config object so another state's slabs can be added. **Check them against the latest TNERC tariff order** (<https://tnerc.tn.gov.in>), because rates can change each July.

## Stack

Next.js 16 (App Router) · TypeScript · official `sarvamai` SDK · no database (readings stay in the browser's localStorage).
