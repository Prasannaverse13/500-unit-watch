# Kaval · காவல் — guards every bill

**An iPhone app that catches the money traps hidden in a Tamil Nadu family's bills, and warns the parents in Tamil, out loud and on WhatsApp.**

Built for the **Sarvam Year-End Hackathon** · Track: **Save More Money**.

**Live server:** <https://kaval-lake.vercel.app> (the iPhone app talks to it; the root page is the 500-Unit Watch web version).

## The headline trap: Tamil Nadu's 500-unit cliff

Tamil Nadu bills homes every two months. At or under 500 units the cheaper schedule applies. Go one unit over and the whole bill moves to the costlier schedule:

| Units in the cycle | Bill (after subsidy) |
|---|---|
| 500 | ₹1,805.00 |
| 501 | ₹2,048.40 |

That one unit costs **₹243.40**. Kaval reads the meter from a photo, forecasts the cycle, asks Sarvam Prism how likely you are to cross, and warns weeks earlier.

## Every other trap

Photograph any bill, SMS or subscription screen, or just say it in Tamil ("நெட்ஃபிளிக்ஸ் மாதம் 649, 5ஆம் தேதி"). Kaval watches for:

| Trap | Example from the sample home |
|---|---|
| Electricity crossing 500 units | 86% chance, ₹243 more on this bill |
| Late fee on a bill due soon | HDFC card due in 2 days, ₹750 late fee |
| Free trial about to turn paid | Spotify trial ends in 2 days, ₹119 |
| Subscription nobody uses | Hotstar unused for 74 days, renews in 3 days, ₹1,499 a year |
| Price increase | ACT Fibernet went from ₹999 to ₹1,178 |
| Two apps doing the same job | Netflix and Prime both in use: drop one and keep ₹3,588 a year |

All trap rules are plain arithmetic in [`mobile/src/lib/traps.ts`](mobile/src/lib/traps.ts) and run on the phone, so every rupee figure can be explained.

## How it reaches the family

- **In the app:** a "you can keep ₹X in the next 30 days" summary, trap cards, the 500-unit grid, and a **Listen** button that reads it all out in Tamil (Bulbul).
- **Phone reminders:** scheduled on the phone itself, 9 am the day before money would be lost.
- **WhatsApp:** the alert as Tamil text plus a Bulbul **voice note**, sent through Twilio. A parent can also send a bill photo to the WhatsApp number and get it read back.

## Screens

| Screen | What it does | Design reference (Refero) |
|---|---|---|
| Onboarding (10 steps) | Language, what Kaval catches, the ₹243 cliff, privacy, who it's for, pick your bills, meter, reminders, WhatsApp | Subo onboarding flow |
| Home | Money you can keep in 30 days, traps, electricity cliff, bills coming up | Subo overview |
| Bills | Grouped by category with totals, search, bills vs subscriptions | Subo list |
| Alerts | Filter pills; Done / Later / Listen; cancel guides; "Kept" history | Coinbase notifications |
| Insights | Cost per month/year, 6-month due chart, category split, biggest bills | Dime insights |
| Calendar | Month grid with dots on due days | Planny calendar |
| Ask Kaval | Chat: type or speak a question; Sarvam 105B answers, Bulbul reads it | — |
| Electricity | 500 grid, Prism chance, 105B saving plan, meter by photo or voice | Copilot threshold tag |
| Add bill | Photo (Document AI), Tamil voice (Saaras + 105B) or typing | Subo |
| Bill detail, Cancel guide | Paid / used today, history, step-by-step cancel for Netflix, Hotstar, Prime, Spotify… | — |
| Me, Family, Reminders, About | Profile, WhatsApp recipients, reminder time and types, privacy | Clearful settings |

## Sarvam products used

| Product | Where | File |
|---|---|---|
| **Document AI (Sarvam Vision)** | Reads any bill / SMS / screenshot into name, amount, due date, cycle, late fee; reads kWh off a meter | `src/app/api/extract-bill/route.ts`, `src/app/api/read-meter/route.ts`, `src/lib/docai.ts` |
| **Sarvam Prism (Decisions API)** | Calibrated probability of crossing 500, and urgency | `src/app/api/decide/route.ts` |
| **Sarvam 105B** | Spoken bill → structured bill; saving plan; voice Q&A over all bills | `src/app/api/listen/route.ts`, `src/app/api/plan/route.ts` |
| **Bulbul v4** | Tamil/English voice in the app and WhatsApp voice notes | `src/app/api/speak/route.ts`, `src/app/api/voice/route.ts` |
| **Saaras v4** | Spoken bills, meter readings and questions | `src/app/api/listen/route.ts` |

Live-test note (2026-12-25): with strict `json_schema`, 105B returned placeholder text, and with reasoning on, long prompts spent the whole token budget thinking. Structured calls therefore run 105B with `reasoning_effort: null` over HTTP (`chatNoReasoning` in `src/lib/sarvam.ts`), validate the JSON, and retry once.

## Repo layout

- `mobile/` — the **Kaval iPhone app** (Expo SDK 58, Expo Router, TypeScript). Bills stay on the phone (expo-sqlite key-value store).
- repo root — the **Next.js 16 server** that holds the Sarvam and Twilio keys. The phone never sees a key. The root page is the original 500-Unit Watch web version.

## Run it

**1. Server** (repo root)

```bash
npm install
cp .env.example .env.local     # SARVAM_API_KEY, and Twilio keys for WhatsApp
npm run dev -- -H 0.0.0.0      # reachable from your phone on the same Wi-Fi
```

**2. iPhone app**

```bash
cd mobile
npm install
cp .env.example .env.local     # EXPO_PUBLIC_API_URL=http://<your PC's LAN IP>:3000
npx expo start                 # scan the QR code with the iPhone camera → opens in Expo Go
```

Tap **Load a sample home** to see every trap at once. The same code runs in a browser: `npx expo start --web`, then open `/?sample` (add `&lang=en` for English).

**3. WhatsApp (optional)**

1. In the Twilio console open Messaging → Try it out → WhatsApp, and note the sandbox join code.
2. From the parent's phone, send `join <code>` to +1 415 523 8886.
3. Put `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` in `.env.local`, add the number in Kaval → Settings, and tap **Send alert now**.
4. Voice notes and the incoming-photo webhook need a public https URL (`PUBLIC_BASE_URL`, e.g. the Vercel deployment). Set the sandbox's "When a message comes in" URL to `https://<server>/api/whatsapp/webhook`.

Sandbox limits: it only sends free-form messages within 24 hours of the person's last message to it, and joins expire after 3 days. A production version would use Meta-approved message templates.

## Checks

- `npm run check` — tariff math against the published worked examples.
- `npx tsc --noEmit` and `npm run lint` in the root; `npx tsc --noEmit` and `npx expo lint` in `mobile/`.

## Tariff source and caveat

The rates in `src/lib/tariff.ts` (copied to `mobile/src/lib/tariff.ts`) are the TNPDCL FY 2025-26 domestic (LT-IA) rates after subsidy, as published by bill-calculator sites. **Check them against the latest TNERC tariff order** (<https://tnerc.tn.gov.in>), because rates can change each July.
