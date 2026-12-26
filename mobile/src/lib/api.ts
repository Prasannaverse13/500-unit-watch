import { bcp } from "./langs";
import { createAudioPlayer, type AudioPlayer } from "expo-audio";
import { File, Paths } from "expo-file-system";

import type { Cycle } from "./forecast";
import type { Bill, Home, Lang } from "./types";

/**
 * The phone never holds the Sarvam or Twilio keys. Every AI call goes to our
 * Next.js server (the root of this repo), which holds the keys.
 * EXPO_PUBLIC_API_URL: the deployed URL, or http://<your-PC-LAN-IP>:3000 while developing.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit): Promise<T> {
  if (!API_URL) throw new ApiError("Server address is not set (EXPO_PUBLIC_API_URL).", "no_server");
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, init);
  } catch {
    throw new ApiError("Can't reach the server. Check the internet connection.", "offline");
  }
  const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  if (!res.ok) throw new ApiError(body.error ?? `Request failed (${res.status})`, body.code);
  return body as T;
}

const json = (data: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(data),
});

/** React Native's FormData takes {uri, name, type} for files. */
function fileField(uri: string, name: string, type: string) {
  return { uri, name, type } as unknown as Blob;
}

const audioType = (uri: string) => (uri.endsWith(".m4a") ? "audio/mp4" : uri.endsWith(".webm") ? "audio/webm" : "audio/mpeg");

export type ExtractedBill = Partial<Pick<Bill, "name" | "category" | "amount" | "cycle" | "nextDue" | "subscription" | "autoRenew" | "lateFee">> & {
  units?: number | null;
  meterReading?: number | null;
  oneTime?: boolean;
  paidOn?: string;
};

/** A bill or meter photo someone sent to the Kaval WhatsApp number. */
export type InboxItem = { id: string; at: string; from: string; bill?: ExtractedBill; meterReading?: number };

export type SyncSnapshot = Pick<Home, "bills" | "meter" | "members" | "prefs" | "trapState" | "lang"> & { name?: string };

export const api = {
  sync(id: string, secret: string, home: SyncSnapshot, ack: string[]) {
    return call<{ code: string; kaval: string; phones: string[]; inbox: InboxItem[] }>("/api/sync", json({ id, secret, home, ack }));
  },

  unsync(id: string, secret: string) {
    return call<{ ok: true }>("/api/sync", { ...json({ id, secret }), method: "DELETE" });
  },

  readMeter(uri: string) {
    const fd = new FormData();
    fd.append("photo", fileField(uri, "meter.jpg", "image/jpeg"));
    return call<{ reading: number; confidence: number | null }>("/api/read-meter", { method: "POST", body: fd });
  },

  extractBill(uri: string) {
    const fd = new FormData();
    fd.append("photo", fileField(uri, "bill.jpg", "image/jpeg"));
    return call<{ bill: ExtractedBill }>("/api/extract-bill", { method: "POST", body: fd });
  },

  listen(uri: string, kind: "reading" | "bill" | "question", context?: { cycle?: Cycle | null; bills?: Bill[]; lang?: Lang }) {
    const fd = new FormData();
    fd.append("audio", fileField(uri, `voice${uri.slice(uri.lastIndexOf("."))}`, audioType(uri)));
    fd.append("kind", kind);
    if (context?.cycle) fd.append("cycle", JSON.stringify(context.cycle));
    if (context?.bills) fd.append("bills", JSON.stringify(context.bills.map(({ name, category, amount, cycle, nextDue, subscription, lastUsed, trial, lateFee }) => ({ name, category, amount, cycle, nextDue, subscription, lastUsed, trial, lateFee }))));
    if (context?.lang) fd.append("lang", context.lang);
    return call<{ transcript: string; reading?: number | null; answer?: string; lang?: string; bill?: ExtractedBill }>("/api/listen", {
      method: "POST",
      body: fd,
    });
  },

  decide(cycle: Cycle, household?: string) {
    return call<{ probability: number; urgency: string }>("/api/decide", json({ cycle, household }));
  },

  plan(cycle: Cycle, appliances: string[], probability: number | null | undefined, lang: Lang) {
    return call<{
      plan: { alert_ta: string; alert_en: string; alert_local?: string; steps: { appliance: string; action_ta: string; action_en: string; action_local?: string; units_saved: number }[] };
      mustSave: number;
    }>("/api/plan", json({ cycle, appliances, probability, lang }));
  },

  ask(question: string, context: { cycle?: Cycle | null; bills?: Bill[]; lang: Lang; history?: { role: string; text: string }[] }) {
    const bills = context.bills?.map(({ name, category, amount, cycle, nextDue, subscription, lastUsed, trial, lateFee }) => ({ name, category, amount, cycle, nextDue, subscription, lastUsed, trial, lateFee }));
    return call<{ answer: string; lang: "ta-IN" | "en-IN" }>("/api/ask", json({ question, cycle: context.cycle, bills, lang: context.lang, history: context.history }));
  },

  speak(text: string, lang: Lang) {
    return call<{ audio: string; mime: string }>("/api/speak", json({ text, lang: bcp(lang) }));
  },

  whatsapp(to: string, text: string, voice?: { text: string; lang: Lang }) {
    return call<{ sid: string; voice: boolean }>("/api/whatsapp/send", json({ to, text, voice: voice && { text: voice.text, lang: bcp(voice.lang) } }));
  },
};


let player: AudioPlayer | null = null;

/** Speak with Sarvam Bulbul: fetch mp3, write it to the cache, play it. */
export async function say(text: string, lang: Lang) {
  const { audio } = await api.speak(text, lang);
  const file = new File(Paths.cache, `say-${Date.now()}.mp3`);
  file.create();
  await file.write(audio, { encoding: "base64" });
  player?.remove();
  player = createAudioPlayer({ uri: file.uri });
  player.play();
}

export function stopSpeaking() {
  player?.pause();
}
