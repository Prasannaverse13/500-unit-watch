# Kaval · காவல்: every bill, guarded

**Kaval tracks a family's bills and subscriptions and warns them before late fees, free-trial charges and electricity slab jumps take their money. It speaks 11 Indian languages, by voice, in an app and on WhatsApp.**

Built for the **Sarvam Year-End Hackathon** · Track: **Save More Money**

- **Try it (no install, no login):** <https://kaval-lake.vercel.app/app>, then tap **Try a sample home**
- **Demo video:** <https://kaval-lake.vercel.app/kaval-demo.mp4>

![Home, Alerts, Ask, Electricity and Home in Hindi](docs/screens.png)

## The problem

Families lose money quietly: a bill paid late, a free trial that starts charging, a subscription nobody opens, a few units too many on the electricity meter. The people paying these bills are often parents, and most money apps expect them to read English and type.

## What Kaval does

- **Add a bill in seconds:** take a photo, say it, or type it. On WhatsApp, send a photo, a PDF or a voice note and it lands in the app.
- **Finds the money traps** and shows how much the family can keep in the next 30 days.
- **Ask by voice:** "Which subscription should I cancel?" The answer comes back in your language, spoken.
- **Electricity:** reads the meter from a photo, forecasts the cycle, gives the chance of crossing 500 units and a plan to stay under.
- **Warns the family:** alerts read aloud, phone reminders, and daily WhatsApp alerts for connected families.
- **Languages:** English, Hindi, Tamil, Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi and Odia.

## The headline trap: Tamil Nadu's 500-unit cliff

Tamil Nadu bills homes every two months. At or under 500 units the cheaper schedule applies. Go one unit over and the whole bill moves to the costlier schedule:

| Units in the cycle | Bill (after subsidy) |
|---|---|
| 500 | ₹1,805.00 |
| 501 | ₹2,048.40 |

That one unit costs **₹243.40**. Kaval reads the meter from a photo, forecasts the cycle, asks Sarvam Prism how likely you are to cross, and warns weeks earlier.

## Every other trap

Photograph any bill, SMS or subscription screen, or just say it in any of 11 languages ("Netflix 649 a month, on the 5th"). Kaval watches for:

| Trap | Example from the sample home |
|---|---|
| Electricity crossing 500 units | 86% chance, ₹243 more on this bill |
| Late fee on a bill due soon | HDFC card due in 2 days, ₹750 late fee |
| Free trial about to turn paid | Spotify trial ends in 2 days, ₹119 |
| Subscription nobody uses | Hotstar unused for 74 days, renews in 3 days, ₹1,499 a year |
| Price increase | ACT Fibernet went from ₹999 to ₹1,178 |
| Two apps doing the same job | Netflix and Prime both in use: drop one and keep ₹3,588 a year |

All trap rules are plain arithmetic in [`mobile/src/lib/traps.ts`](mobile/src/lib/traps.ts) and run on the phone, so every rupee figure can be explained.

## Sarvam products used

| Product | What it does in Kaval | File |
|---|---|---|
| **Sarvam Vision (Document AI)** | Reads bill photos, PDFs and screenshots; reads units off a meter | `src/lib/docai.ts`, `src/app/api/extract-bill/route.ts`, `src/app/api/read-meter/route.ts` |
| **Saaras v4** | Turns spoken bills, meter readings, questions and WhatsApp voice notes into text | `src/lib/voiceNote.ts`, `src/app/api/listen/route.ts` |
| **Sarvam 105B** | Pulls bill details out of text, answers questions about the bills, writes the saving plan | `src/lib/voiceNote.ts`, `src/lib/answer.ts`, `src/app/api/plan/route.ts` |
| **Sarvam Prism (Decisions API)** | Chance of crossing 500 units, and urgency | `src/app/api/decide/route.ts` |
| **Bulbul v4** | Speaks alerts and answers, in the app and as WhatsApp voice replies | `src/app/api/speak/route.ts`, `src/app/api/voice/route.ts` |
| **Sarvam Translate** | App text in 11 languages, and translating model text at request time | `scripts/i18n.mjs`, `src/lib/lang.ts` |

Live-test note (2026-12-25): with strict `json_schema`, 105B returned placeholder text, and with reasoning on, long prompts spent the whole token budget thinking. Structured calls therefore run 105B with `reasoning_effort: null` over HTTP (`chatNoReasoning` in `src/lib/sarvam.ts`), validate the JSON, and retry once.

## How it is built

- `mobile/`: the Kaval app (Expo SDK 58, Expo Router, TypeScript). Runs on iPhone through Expo Go and in the browser at `/app`. Bills stay on the device unless the family connects WhatsApp.
- Repo root: the Next.js 16 server on Vercel. It holds every key; the app never sees one.
- WhatsApp: Meta Cloud API webhook at `/api/whatsapp/meta`. Upstash Redis keeps the shared copy for connected families, and Vercel Cron sends the daily alerts.
- `public/app`: the built web version, made by `npm run web:build`.

## Run it

**1. Server** (repo root)

```bash
npm install
cp .env.example .env.local     # only SARVAM_API_KEY is needed to start
npm run dev -- -H 0.0.0.0      # reachable from your phone on the same Wi-Fi
```

**2. App**

```bash
cd mobile
npm install
cp .env.example .env.local     # EXPO_PUBLIC_API_URL=http://<your computer's LAN IP>:3000
npx expo start                 # scan the QR code with an iPhone (Expo Go), or press w for the browser
```

**3. WhatsApp (optional).** Fill in the `WHATSAPP_*`, `KV_REST_API_*` and `CRON_SECRET` values described in [`.env.example`](.env.example), then set Meta's webhook URL to `https://<server>/api/whatsapp/meta`. The hosted demo uses Meta's test number, which replies only to numbers registered as testers, so please try the web app.

## Checks

- `npm run check`: tariff math against the published worked examples.
- `npx tsc --noEmit` and `npm run lint` in the root; `npx tsc --noEmit` and `npx expo lint` in `mobile/`.

## Tariff source and caveat

The rates in `src/lib/tariff.ts` (copied to `mobile/src/lib/tariff.ts`) are the TNPDCL FY 2025-26 domestic (LT-IA) rates after subsidy, as published by bill-calculator sites. **Check them against the latest TNERC tariff order** (<https://tnerc.tn.gov.in>), because rates can change each July.
