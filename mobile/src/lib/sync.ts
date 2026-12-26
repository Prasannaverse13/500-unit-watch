import { api, type InboxItem } from "./api";
import { addDays, today } from "./dates";
import { getHome, newId, setHome } from "./store";
import type { Bill, Home } from "./types";

/**
 * "Connect WhatsApp": the only time bills leave the phone. Once connected,
 * the app sends its bills to the Kaval server so the server can
 * - send WhatsApp alerts every morning, even when the app is closed, and
 * - hand back bill photos the family sent to the Kaval WhatsApp number.
 * Disconnecting deletes the server copy.
 */

function randomKey(len: number) {
  const bytes = new Uint8Array(len);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < len; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
}

const snapshot = (h: Home) => ({
  bills: h.bills,
  meter: h.meter,
  members: h.members,
  prefs: h.prefs,
  trapState: h.trapState,
  lang: h.lang,
  name: h.profile.name,
});

/** Turn a WhatsApp photo into a bill, or update the bill with the same name. */
function mergeItem(h: Home, item: InboxItem): Home {
  if (item.meterReading) {
    const reading = { date: today(), value: item.meterReading, source: "photo" as const };
    return {
      ...h,
      meter: h.meter ? { ...h.meter, readings: [...h.meter.readings, reading] } : { startDate: today(), startReading: item.meterReading, readings: [] },
    };
  }
  const b = item.bill;
  if (!b || (!b.name && !b.amount)) return h;
  if (b.oneTime) {
    if (!b.amount) return h;
    const spend = { id: newId(), name: b.name ?? "Receipt", amount: b.amount, date: b.paidOn ?? item.at.slice(0, 10), source: "whatsapp" as const };
    return { ...h, spends: [...h.spends, spend].slice(-200) };
  }
  const same = b.name ? h.bills.find((x) => x.name.toLowerCase() === b.name!.toLowerCase()) : undefined;
  if (same) {
    const updated: Bill = {
      ...same,
      amount: b.amount ?? same.amount,
      nextDue: b.nextDue ?? same.nextDue,
      paid: false,
      needsReview: false,
      history: b.amount && b.amount !== same.amount ? [...same.history, { date: today(), amount: same.amount }] : same.history,
    };
    return { ...h, bills: h.bills.map((x) => (x.id === same.id ? updated : x)) };
  }
  const category = b.category ?? "other";
  const bill: Bill = {
    id: newId(),
    name: b.name ?? "Bill",
    category,
    subscription: b.subscription ?? false,
    amount: b.amount ?? 0,
    cycle: b.cycle ?? (category === "electricity" ? "bimonthly" : "monthly"),
    nextDue: b.nextDue ?? addDays(today(), 30),
    autoRenew: b.autoRenew ?? false,
    lateFee: b.lateFee,
    history: [],
    paid: false,
    source: "whatsapp",
    // Without an amount and a due date the alerts would guess: ask the family to check it.
    needsReview: !b.amount || !b.nextDue,
  };
  return { ...h, bills: [...h.bills, bill] };
}

/** Bills that already existed and were refreshed from a photo (a new amount or due date). */
function countUpdated(before: Home, after: Home) {
  const old = new Map(before.bills.map((b) => [b.id, b]));
  return after.bills.filter((b) => old.has(b.id) && old.get(b.id) !== b).length;
}

let running: Promise<SyncResult> | null = null;

export type SyncResult = { bills: number; spends: number };

/** Sync now. Returns how many WhatsApp photos were added to the app, as bills and as one-time spends. */
export function syncNow(): Promise<SyncResult> {
  if (running) return running;
  running = (async () => {
    const h = getHome();
    if (!h.sync) return { bills: 0, spends: 0 };
    const { id, secret, seen } = h.sync;
    const res = await api.sync(id, secret, snapshot(h), seen);
    const fresh = res.inbox.filter((i) => !seen.includes(i.id));
    let counted: SyncResult = { bills: 0, spends: 0 };
    setHome((cur) => {
      if (!cur.sync) return cur;
      const merged = fresh.reduce(mergeItem, cur);
      counted = { bills: merged.bills.length - cur.bills.length + (fresh.length ? countUpdated(cur, merged) : 0), spends: merged.spends.length - cur.spends.length };
      // Keep only ids the server still holds; the rest were dropped after our ack.
      const keep = new Set(res.inbox.map((i) => i.id));
      return {
        ...merged,
        sync: { ...cur.sync, code: res.code, kaval: res.kaval, phones: res.phones, seen: [...seen.filter((s) => keep.has(s)), ...fresh.map((i) => i.id)], last: new Date().toISOString() },
      };
    });
    return counted;
  })().finally(() => {
    running = null;
  });
  return running;
}

/** First tap on "Connect WhatsApp": make this phone's key and turn on automatic alerts. */
export async function connect() {
  setHome((h) => (h.sync ? h : { ...h, prefs: { ...h.prefs, autoWhatsapp: true }, sync: { id: randomKey(24), secret: randomKey(32), phones: [], seen: [] } }));
  await syncNow();
  return getHome().sync!;
}

/** Disconnect: the server forgets this household. */
export async function disconnect() {
  const s = getHome().sync;
  if (s) await api.unsync(s.id, s.secret);
  setHome((h) => ({ ...h, sync: undefined }));
}

/** The message a number sends to join, and the wa.me link that types it for them. */
export const joinText = (code: string) => `KAVAL ${code}`;
export const joinLink = (kaval: string, code: string) => `https://wa.me/${kaval}?text=${encodeURIComponent(joinText(code))}`;
