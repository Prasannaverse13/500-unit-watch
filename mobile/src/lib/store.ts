import { kv } from "./kv";
import { useSyncExternalStore } from "react";

import { addDays, today } from "./dates";
import type { Bill, Home, Lang } from "./types";

/**
 * Everything lives on the phone (expo-sqlite key-value store). No login, no
 * cloud copy of the family's bills. The only things that leave the phone
 * are the photo/voice being read and the WhatsApp alert text.
 */

const KEY = "kaval:v1";

const EMPTY: Home = { bills: [], meter: null, appliances: [], whatsapp: "", lang: "ta", notified: {} };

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
