import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * WhatsApp through Twilio's Messaging API (sandbox for the hackathon).
 * Used when Meta's WhatsApp API isn't configured (see whatsapp.ts).
 * Env: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM (default: the sandbox number).
 * Sandbox rule: free-form messages only reach people who messaged the sandbox in the last 24 hours.
 */
export class TwilioConfigError extends Error {
  constructor() {
    super("WhatsApp isn't set up: add TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN to the server env.");
  }
}

function creds() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) throw new TwilioConfigError();
  return { sid, token, from: process.env.TWILIO_WHATSAPP_FROM || "whatsapp:+14155238886" };
}

export const basicAuth = () => {
  const { sid, token } = creds();
  return `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`;
};

export async function sendTwilio(to: string, msg: { body?: string; mediaUrl?: string }) {
  const { sid, from } = creds();
  const form = new URLSearchParams({ To: to.startsWith("whatsapp:") ? to : `whatsapp:${to}`, From: from });
  if (msg.body) form.set("Body", msg.body.slice(0, 1600));
  if (msg.mediaUrl) form.set("MediaUrl", msg.mediaUrl);
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: { authorization: basicAuth(), "content-type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const json = (await res.json().catch(() => ({}))) as { sid?: string; message?: string; code?: number };
  if (!res.ok) {
    const hint = json.code === 63015 ? " This number hasn't joined the WhatsApp sandbox yet (send the join code first)." : "";
    throw Object.assign(new Error(`${json.message ?? `WhatsApp send failed (${res.status})`}${hint}`), { statusCode: res.status === 401 ? 503 : 502 });
  }
  return json.sid ?? "";
}

/** Signed links let Twilio fetch a Bulbul voice note without opening a free TTS endpoint to the world. */
const secret = () => process.env.TWILIO_AUTH_TOKEN || process.env.SARVAM_API_KEY || "dev";
export const sign = (s: string) => createHmac("sha256", secret()).update(s).digest("base64url").slice(0, 32);
export function verify(s: string, sig: string) {
  const a = Buffer.from(sign(s));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Public https base URL Twilio can reach, or null when running on a LAN/localhost. */
export function publicBase(req: Request) {
  const env = process.env.PUBLIC_BASE_URL;
  if (env) return env.replace(/\/$/, "");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  const proto = req.headers.get("x-forwarded-proto") ?? "http";
  if (proto !== "https" || /^(localhost|127\.|10\.|192\.168\.|172\.)/.test(host)) return null;
  return `https://${host}`;
}
