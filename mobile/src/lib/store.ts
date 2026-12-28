import { kv } from "./kv";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

import { addDays, today } from "./dates";
import type { Bill, Home, Lang } from "./types";

/**
 * Everything lives on the phone (expo-sqlite key-value store). No login.
 * What leaves the phone: the photo/voice being read, the WhatsApp alert text,
 * and, only after "Connect WhatsApp", a synced copy of the bills (see sync.ts).
 */

const KEY = "kaval:v1";

export const DEFAULT_PREFS: Home["prefs"] = {
  reminderHour: 9,
  daysBefore: 1,
  kinds: { cliff: true, late_fee: true, unused: true, renewal: true, trial: true, price_hike: true, duplicate: false },
  autoWhatsapp: false,
};

const EMPTY: Home = {
  onboarded: false,
  profile: { name: "", mode: "both" },
  members: [],
  trapState: {},
  wins: [],
  prefs: DEFAULT_PREFS,
  chat: [],
  bills: [],
  spends: [],
  meter: null,
  appliances: [],
  whatsapp: "",
  // The phone app is made for Tamil homes first; the web demo is tried by people from all over India.
  lang: Platform.OS === "web" ? "en" : "ta",
  notified: {},
};

function load(): Home {
  try {
    const raw = kv.get(KEY);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<Home>) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

let state: Home = load();
const listeners = new Set<() => void>();

export function getHome() {
  return state;
}

export function setHome(next: Home | ((h: Home) => Home)) {
  state = typeof next === "function" ? next(state) : next;
  try {
    kv.set(KEY, JSON.stringify(state));
  } catch {
    // storage unavailable (some web browsers): keep working in memory
  }
  listeners.forEach((l) => l());
}

export function useHome() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

export const setLang = (lang: Lang) => setHome((h) => ({ ...h, lang }));

export const newId = () => Math.random().toString(36).slice(2, 10);

export function upsertBill(bill: Bill) {
  setHome((h) => {
    const exists = h.bills.some((b) => b.id === bill.id);
    return { ...h, bills: exists ? h.bills.map((b) => (b.id === bill.id ? bill : b)) : [...h.bills, bill] };
  });
}

export function removeBill(id: string) {
  setHome((h) => ({ ...h, bills: h.bills.filter((b) => b.id !== id) }));
}

const STEP: Record<Bill["cycle"], number> = { monthly: 1, bimonthly: 2, quarterly: 3, yearly: 12 };

/** Mark paid: record the payment and move the due date to the next cycle. */
export function markPaid(id: string) {
  setHome((h) => ({
    ...h,
    bills: h.bills.map((b) => {
      if (b.id !== id) return b;
      const d = new Date(`${b.nextDue}T00:00:00`);
      d.setMonth(d.getMonth() + STEP[b.cycle]);
      return { ...b, paid: false, history: [...b.history, { date: today(), amount: b.amount }], nextDue: today(d) };
    }),
  }));
}

export function markUsed(id: string) {
  setHome((h) => ({ ...h, bills: h.bills.map((b) => (b.id === id ? { ...b, lastUsed: today() } : b)) }));
}

/** A believable Chennai household, so a judge sees every trap in one tap. */
export function sampleHome(lang: Lang): Home {
  const t = today();
  const bill = (b: Omit<Bill, "id" | "source" | "paid" | "history"> & Partial<Bill>): Bill => ({
    id: newId(),
    source: "sample",
    paid: false,
    history: [],
    ...b,
  });
  return {
    ...state,
    onboarded: true,
    profile: state.profile.name ? state.profile : { name: "Kamala", mode: "both" },
    trapState: {},
    wins: [
      { id: "w1", date: addDays(t, -12), amount: 299, title: { ta: "ZEE5 சந்தா ரத்து", en: "Cancelled ZEE5" } },
      { id: "w2", date: addDays(t, -5), amount: 500, title: { ta: "கிரெடிட் கார்டு தாமதக் கட்டணம் தவிர்ப்பு", en: "Avoided a card late fee" } },
    ],
    lang,
    whatsapp: state.whatsapp,
    notified: {},
    appliances: ["ac", "fridge", "pump", "fan", "tv", "geyser"],
    meter: {
      startDate: addDays(t, -41),
      startReading: 18240,
      readings: [
        { date: addDays(t, -30), value: 18332, source: "typed" },
        { date: addDays(t, -16), value: 18430, source: "typed" },
        { date: addDays(t, -2), value: 18585, source: "photo" },
      ],
    },
    bills: [
      bill({ name: "TNEB Electricity", category: "electricity", subscription: false, amount: 1805, cycle: "bimonthly", nextDue: addDays(t, 19), autoRenew: false }),
      bill({ name: "HDFC Credit Card", category: "credit_card", subscription: false, amount: 8420, cycle: "monthly", nextDue: addDays(t, 2), autoRenew: false, lateFee: 750 }),
      bill({ name: "ACT Fibernet", category: "broadband", subscription: false, amount: 1178, cycle: "monthly", nextDue: addDays(t, 9), autoRenew: false, history: [{ date: addDays(t, -21), amount: 999 }] }),
      bill({ name: "Jio Postpaid", category: "mobile", subscription: false, amount: 449, cycle: "monthly", nextDue: addDays(t, 12), autoRenew: false }),
      bill({ name: "Netflix", category: "ott", subscription: true, amount: 649, cycle: "monthly", nextDue: addDays(t, 4), autoRenew: true, lastUsed: addDays(t, -2) }),
      bill({ name: "Disney+ Hotstar", category: "ott", subscription: true, amount: 1499, cycle: "yearly", nextDue: addDays(t, 3), autoRenew: true, lastUsed: addDays(t, -74) }),
      bill({ name: "Amazon Prime", category: "ott", subscription: true, amount: 299, cycle: "monthly", nextDue: addDays(t, 16), autoRenew: true, lastUsed: addDays(t, -6) }),
      bill({ name: "Spotify", category: "music", subscription: true, amount: 119, cycle: "monthly", nextDue: addDays(t, 2), autoRenew: true, trial: true }),
      bill({ name: "LIC Premium", category: "insurance", subscription: false, amount: 12650, cycle: "yearly", nextDue: addDays(t, 27), autoRenew: false }),
    ],
  };
}

/** Mark a trap handled (counts toward savings) or snooze it for a few days. */
export function resolveTrap(id: string, saving: number, title: { ta: string; en: string }) {
  setHome((h) => ({
    ...h,
    trapState: { ...h.trapState, [id]: { status: "done", at: today() } },
    wins: saving > 0 ? [...h.wins, { id: `${id}:${today()}`, date: today(), amount: Math.round(saving), title }] : h.wins,
  }));
}

export function snoozeTrap(id: string, days = 3) {
  setHome((h) => ({ ...h, trapState: { ...h.trapState, [id]: { status: "snoozed", at: today(), until: addDays(today(), days) } } }));
}

export function reopenTrap(id: string) {
  setHome((h) => {
    const { [id]: _drop, ...rest } = h.trapState;
    return { ...h, trapState: rest };
  });
}

/** Cancelling a subscription: remove it and log the yearly saving as a win. */
export function cancelSubscription(id: string, yearly: number, name: string) {
  setHome((h) => ({
    ...h,
    bills: h.bills.filter((b) => b.id !== id),
    wins: [...h.wins, { id: `cancel:${id}`, date: today(), amount: Math.round(yearly), title: { ta: `${name} ரத்து`, en: `Cancelled ${name}` } }],
  }));
}
