import "server-only";

import { createHash, randomInt, timingSafeEqual } from "node:crypto";

// The trap engine and message wording are shared with the phone app, so a
// WhatsApp alert from the server reads exactly like the one in the app.
import { digestSpeech, digestText } from "../../mobile/src/lib/digest";
import { activeTraps, type Trap } from "../../mobile/src/lib/traps";
import type { Home, Lang } from "../../mobile/src/lib/types";

import type { CleanBill } from "@/lib/billShape";
import { db } from "@/lib/db";
import { bcp } from "@/lib/lang";
import { outsideWindow, sendAlertTemplate, sendWhatsApp, voiceLink } from "@/lib/whatsapp";

/**
 * A household that turned on "Connect WhatsApp" in the app.
 * - The phone keeps the real copy; the server keeps the last synced snapshot
 *   so it can send alerts while the app is closed.
 * - WhatsApp numbers join by sending "KAVAL <code>" to the Kaval number,
 *   which proves they own the number (and opens WhatsApp's 24-hour window).
 * - Photos sent from a joined number wait in `inbox` until the app picks them up.
 * Keys: hh:<id>, code:<code>, phone:<digits>, and the set "households".
 */
export type Snapshot = Pick<Home, "bills" | "meter" | "members" | "prefs" | "trapState" | "lang"> & { name?: string };

export type InboxItem = { id: string; at: string; from: string; bill?: CleanBill; meterReading?: number };

export type Household = {
  id: string;
  secretHash: string;
  code: string;
  home: Snapshot | null;
  phones: string[];
  inbox: InboxItem[];
  /** alert key → date sent, so each trap is sent once */
  sent: Record<string, string>;
  updated: string;
};

const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export const digits = (phone: string) => phone.replace(/\D/g, "");
const now = () => new Date().toISOString();

/** The Kaval WhatsApp number people message. */
export const kavalNumber = () => digits(process.env.WHATSAPP_DISPLAY_NUMBER || "+15556667067");

// No 0/O/1/I/L: easy to read out to a parent over the phone.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
async function newCode() {
  for (;;) {
    const code = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
    if (!(await db.get(`code:${code}`))) return code;
  }
}

const save = (h: Household) => db.set(`hh:${h.id}`, { ...h, updated: now() });

/** Find or create the household. Returns null when the secret doesn't match. */
export async function openHousehold(id: string, secret: string): Promise<Household | null> {
  if (!/^[a-z0-9]{16,64}$/.test(id) || secret.length < 16) return null;
  const h = await db.get<Household>(`hh:${id}`);
  if (h) {
    const a = Buffer.from(h.secretHash);
    const b = Buffer.from(hash(secret));
    return a.length === b.length && timingSafeEqual(a, b) ? h : null;
  }
  const fresh: Household = { id, secretHash: hash(secret), code: await newCode(), home: null, phones: [], inbox: [], sent: {}, updated: now() };
  await db.set(`code:${fresh.code}`, id);
  await db.sadd("households", id);
  await save(fresh);
  return fresh;
}

/** Store the app's latest data and drop inbox items the app has saved. */
export async function syncHousehold(h: Household, home: Snapshot, ack: string[]) {
  const next = { ...h, home, inbox: h.inbox.filter((i) => !ack.includes(i.id)) };
  await save(next);
  return next;
}

export async function deleteHousehold(h: Household) {
  await Promise.all([db.del(`hh:${h.id}`), db.del(`code:${h.code}`), db.srem("households", h.id), ...h.phones.map((p) => db.del(`phone:${p}`))]);
}

/** "KAVAL ABC234" from WhatsApp: join that number to the household. */
export async function linkPhone(code: string, phone: string) {
  const id = await db.get<string>(`code:${code.toUpperCase()}`);
  const h = id ? await db.get<Household>(`hh:${id}`) : null;
  if (!h) return null;
  const p = digits(phone);
  // A number belongs to one household: leaving the old one first.
  const old = await db.get<string>(`phone:${p}`);
  if (old && old !== h.id) {
    const o = await db.get<Household>(`hh:${old}`);
    if (o) await save({ ...o, phones: o.phones.filter((x) => x !== p) });
  }
  await db.set(`phone:${p}`, h.id);
  const next = { ...h, phones: h.phones.includes(p) ? h.phones : [...h.phones, p] };
  await save(next);
  return next;
}

export async function householdFor(phone: string) {
  const id = await db.get<string>(`phone:${digits(phone)}`);
  return id ? db.get<Household>(`hh:${id}`) : null;
}

/** A bill or meter photo read on WhatsApp: keep it for the app to pick up. */
export async function addToInbox(phone: string, item: Omit<InboxItem, "id" | "at" | "from">) {
  const h = await householdFor(phone);
  if (!h) return false;
  const entry: InboxItem = { id: Math.random().toString(36).slice(2, 10), at: now(), from: digits(phone), ...item };
  await save({ ...h, inbox: [...h.inbox, entry].slice(-30) });
  return true;
}

const EMPTY_HOME: Home = {
  onboarded: true,
  profile: { name: "", mode: "both" },
  members: [],
  trapState: {},
  wins: [],
  prefs: { reminderHour: 9, daysBefore: 1, kinds: {}, autoWhatsapp: true },
  chat: [],
  spends: [],
  bills: [],
  meter: null,
  appliances: [],
  whatsapp: "",
  lang: "ta",
  notified: {},
};

/** One alert per trap per due date (a bill paid and due again next month is a new alert). */
function alertKey(t: Trap, home: Home) {
  const due = t.billId ? home.bills.find((b) => b.id === t.billId)?.nextDue : home.meter?.startDate;
  return `${t.id}@${due ?? ""}`;
}

/** Traps worth a WhatsApp message that this household hasn't been sent yet. */
export function freshTraps(h: Household) {
  if (!h.home) return { home: null, fresh: [] as Trap[] };
  const home: Home = { ...EMPTY_HOME, ...h.home };
  if (!home.prefs.autoWhatsapp) return { home, fresh: [] as Trap[] };
  const fresh = activeTraps(home).filter((t) => t.severity !== "low" && home.prefs.kinds?.[t.kind] !== false && !h.sent[alertKey(t, home)]);
  return { home, fresh };
}

/**
 * Send new traps to every joined number, in that person's language, with a
 * Tamil/English voice note. Marks them sent only when someone received them,
 * so a number outside the 24-hour window gets them on a later run.
 */
export async function sendAlerts(h: Household, base: string | null) {
  const { home, fresh } = freshTraps(h);
  if (!home || !fresh.length || !h.phones.length) return { sent: 0, failed: 0 };
  let sent = 0;
  let failed = 0;
  for (const phone of h.phones) {
    const member = home.members.find((m) => digits(m.whatsapp) === phone);
    const lang: Lang = member?.lang ?? home.lang;
    const text = digestText(fresh, lang);
    try {
      await sendWhatsApp(`+${phone}`, { body: text });
      if (base) await sendWhatsApp(`+${phone}`, { mediaUrl: voiceLink(base, digestSpeech(fresh, lang), bcp(lang)) }).catch(() => {});
      sent++;
    } catch (e) {
      if (outsideWindow(e) && (await sendAlertTemplate(`+${phone}`, text, lang).catch(() => false))) sent++;
      else {
        failed++;
        console.error("[alerts]", h.id, (e as Error).message);
      }
    }
  }
  if (sent) {
    const stamp = now().slice(0, 10);
    const latest = (await db.get<Household>(`hh:${h.id}`)) ?? h;
    await save({ ...latest, sent: { ...latest.sent, ...Object.fromEntries(fresh.map((t) => [alertKey(t, home), stamp])) } });
  }
  return { sent, failed };
}

export const allHouseholds = () => db.smembers("households");
export const getHousehold = (id: string) => db.get<Household>(`hh:${id}`);
