import { bcp } from "./langs";
import { createAudioPlayer, type AudioPlayer } from "expo-audio";
import { File, Paths, UploadType } from "expo-file-system";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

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
/**
 * Add a picked or recorded file to a form. On a phone React Native reads the
 * file from {uri, name, type}; in a browser the uri is a blob: or data: URL,
 * so the real bytes are fetched and sent with their real type (webm, png...).
 */
async function addFile(fd: FormData, field: string, uri: string, name: string, type: string) {
  if (Platform.OS !== "web") return fd.append(field, fileField(uri, name, type));
  const blob = await (await fetch(uri)).blob();
  const t = blob.type || type;
  const ext = t.includes("png") ? "png" : t.includes("webm") ? "webm" : t.includes("mp4") ? "m4a" : t.includes("ogg") ? "ogg" : t.includes("wav") ? "wav" : name.split(".").pop();
  fd.append(field, blob, `${name.split(".")[0]}.${ext}`);
}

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

  async readMeter(uri: string) {
    const fd = new FormData();
    await addFile(fd, "photo", uri, "meter.jpg", "image/jpeg");
    return call<{ reading: number; confidence: number | null }>("/api/read-meter", { method: "POST", body: fd });
  },

  async extractBill(uri: string) {
    const fd = new FormData();
    await addFile(fd, "photo", uri, "bill.jpg", "image/jpeg");
    return call<{ bill: ExtractedBill }>("/api/extract-bill", { method: "POST", body: fd });
  },

  async listen(uri: string, kind: "reading" | "bill" | "question", context?: { cycle?: Cycle | null; bills?: Bill[]; lang?: Lang }) {
    type Heard = { transcript: string; reading?: number | null; answer?: string; lang?: string; bill?: ExtractedBill };
    const params: Record<string, string> = { kind };
    if (context?.cycle) params.cycle = JSON.stringify(context.cycle);
    if (context?.bills) params.bills = JSON.stringify(context.bills.map(({ name, category, amount, cycle, nextDue, subscription, lastUsed, trial, lateFee }) => ({ name, category, amount, cycle, nextDue, subscription, lastUsed, trial, lateFee })));
    if (context?.lang) params.lang = context.lang;

    // iPhone recordings go up through the native uploader: React Native's
    // fetch could not read the recorder's file and failed as "offline".
    if (Platform.OS !== "web") {
      const file = new File(uri);
      if (!file.exists || !file.size) throw new ApiError("The recording was empty. Tap the mic, speak, then tap it again.", "no_audio");
      let res: { status: number; body: string } | null = null;
      try {
        res = await file.upload(`${API_URL}/api/listen`, { uploadType: UploadType.MULTIPART, fieldName: "audio", mimeType: audioType(uri), parameters: params });
      } catch {
        res = null; // fall back to fetch below
      }
      if (res) {
        let body: Heard & { error?: string; code?: string } = { transcript: "" };
        try {
          body = JSON.parse(res.body);
        } catch {}
        if (res.status < 200 || res.status >= 300) throw new ApiError(body.error ?? `Request failed (${res.status})`, body.code);
        return body as Heard;
      }
    }

    const fd = new FormData();
    await addFile(fd, "audio", uri, `voice${uri.lastIndexOf(".") > uri.lastIndexOf("/") ? uri.slice(uri.lastIndexOf(".")) : ".m4a"}`, audioType(uri));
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


// One voice at a time. Every say() takes a turn number; a newer say() or a
// stop cancels the older one, even while its audio is still downloading,
// so tapping Listen twice can never queue the same sentence again.
let player: AudioPlayer | null = null;
let turn = 0;
let finish: (() => void) | null = null;
let speaking = false;
const listeners = new Set<() => void>();
const setSpeaking = (v: boolean) => {
  speaking = v;
  listeners.forEach((l) => l());
};

function release() {
  const p = player;
  player = null;
  if (p) {
    try {
      p.pause();
      p.remove();
    } catch {}
  }
  finish?.();
  finish = null;
}

/** Speak with Sarvam Bulbul. Resolves when the voice finishes or is stopped. */
export async function say(text: string, lang: Lang) {
  const mine = ++turn;
  release();
  setSpeaking(true);
  try {
    const { audio, mime } = await api.speak(text, lang);
    if (mine !== turn) return;
    // Phones play a cached file; a browser plays the audio straight from a data URL.
    let src = `data:${mime || "audio/mpeg"};base64,${audio}`;
    if (Platform.OS !== "web") {
      const file = new File(Paths.cache, `say-${Date.now()}.mp3`);
      file.create();
      await file.write(audio, { encoding: "base64" });
      src = file.uri;
    }
    if (mine !== turn) return;
    const p = createAudioPlayer({ uri: src });
    p.loop = false;
    player = p;
    await new Promise<void>((resolve) => {
      finish = resolve;
      p.addListener("playbackStatusUpdate", (s) => {
        if (s.didJustFinish && player === p) release();
      });
      p.play();
    });
  } finally {
    if (mine === turn) setSpeaking(false);
  }
}

/** Stop the voice now (the Stop button, or before the mic starts). */
export function stopSpeaking() {
  turn++;
  release();
  setSpeaking(false);
}

/** true while Kaval is fetching or playing a voice. */
export function useSpeaking() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => speaking,
  );
}
