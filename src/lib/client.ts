"use client";

import type { Cycle } from "./forecast";
import type { Plan } from "./offlinePlan";

export class ApiError extends Error {
  constructor(
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

async function call<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.error ?? `Request failed (${res.status})`, body.code);
  return body as T;
}

const json = (data: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});

export const api = {
  readMeter: (photo: Blob) => {
    const fd = new FormData();
    fd.append("photo", photo, "meter.jpg");
    return call<{ reading: number; confidence: number | null }>("/api/read-meter", { method: "POST", body: fd });
  },
  decide: (cycle: Cycle, household: string) =>
    call<{ probability: number | null; urgency: string | null }>("/api/decide", json({ cycle, household })),
  plan: (cycle: Cycle, appliances: string[], probability: number | null) =>
    call<{ plan: Plan; mustSave: number }>("/api/plan", json({ cycle, appliances, probability })),
  speak: (text: string, lang: "ta-IN" | "en-IN") => call<{ audio: string; mime: string }>("/api/speak", json({ text, lang })),
  listen: (audio: Blob, kind: "reading" | "question", cycle?: Cycle) => {
    const fd = new FormData();
    fd.append("audio", audio, "voice.webm");
    fd.append("kind", kind);
    if (cycle) fd.append("cycle", JSON.stringify(cycle));
    return call<{ transcript: string; reading?: number | null; answer?: string; lang?: "ta-IN" | "en-IN" }>("/api/listen", {
      method: "POST",
      body: fd,
    });
  },
};

/** Downscale and re-encode any camera photo (including HEIC on iOS) to JPEG. */
export async function toJpeg(file: File, maxSide = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? file), "image/jpeg", 0.9));
}

let current: HTMLAudioElement | null = null;
export function playBase64(audio: string, mime: string) {
  current?.pause();
  current = new Audio(`data:${mime};base64,${audio}`);
  return current.play();
}
