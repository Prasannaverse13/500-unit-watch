import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import { TwilioConfigError, sendTwilio } from "@/lib/twilio";

/**
 * One way to send WhatsApp, two providers:
 * - Meta's WhatsApp Cloud API, when WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID are set
 *   (free test number from developers.facebook.com: works on any account).
 * - Otherwise Twilio (sandbox), when TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN are set.
 * Both follow WhatsApp's rule: free-form messages only reach someone who messaged
 * the business number in the last 24 hours.
 */
export class WhatsAppConfigError extends Error {
  constructor() {
    super("WhatsApp isn't set up: add WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID (Meta) or the Twilio keys to the server env.");
  }
}

const GRAPH = () => `https://graph.facebook.com/${process.env.WHATSAPP_GRAPH_VERSION || "v24.0"}`;

function meta() {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  return token && phoneId ? { token, phoneId } : null;
}

export const provider = () => (meta() ? "meta" : process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN ? "twilio" : null);

const META_HINTS: Record<number, string> = {
  131047: " They haven't messaged the Kaval number in the last 24 hours: ask them to send “hi” to it first.",
  131030: " This number isn't on the test number's allowed list: add it under WhatsApp → API Setup → To in the Meta app.",
  190: " The Meta access token has expired: make a new one in the Meta app and update WHATSAPP_TOKEN.",
};

async function sendMeta(to: string, msg: { body?: string; mediaUrl?: string }) {
  const { token, phoneId } = meta()!;
  const payload = msg.mediaUrl
    ? { type: "audio", audio: { link: msg.mediaUrl } }
    : { type: "text", text: { body: (msg.body ?? "").slice(0, 4096), preview_url: false } };
  const res = await fetch(`${GRAPH()}/${phoneId}/messages`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to: to.replace(/\D/g, ""), ...payload }),
  });
  const json = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string; code?: number } };
  if (!res.ok) {
    const code = json.error?.code ?? 0;
    throw Object.assign(new Error(`${json.error?.message ?? `WhatsApp send failed (${res.status})`}${META_HINTS[code] ?? ""}`), {
      statusCode: code === 190 || res.status === 401 ? 503 : 502,
    });
  }
  return json.messages?.[0]?.id ?? "";
}

export async function sendWhatsApp(to: string, msg: { body?: string; mediaUrl?: string }) {
  const p = provider();
  if (p === "meta") return sendMeta(to, msg);
  if (p === "twilio") {
    try {
      return await sendTwilio(to, msg);
    } catch (e) {
      if (e instanceof TwilioConfigError) throw new WhatsAppConfigError();
      if (/ContentSid Required/i.test((e as Error).message))
        throw Object.assign(new Error("This number hasn't messaged the Kaval WhatsApp number in the last 24 hours (or hasn't joined the sandbox)."), { statusCode: 502 });
      throw e;
    }
  }
  throw new WhatsAppConfigError();
}

/** Download a photo someone sent to the Kaval number on WhatsApp (Meta webhook gives a media id). */
export async function metaMedia(id: string) {
  const { token } = meta() ?? {};
  if (!token) throw new WhatsAppConfigError();
  const info = (await (await fetch(`${GRAPH()}/${id}`, { headers: { authorization: `Bearer ${token}` } })).json()) as { url?: string; mime_type?: string };
  if (!info.url) throw new Error("Couldn't find that WhatsApp photo.");
  const blob = await (await fetch(info.url, { headers: { authorization: `Bearer ${token}` } })).blob();
  return { blob, type: info.mime_type ?? blob.type };
}

/** Meta signs each webhook POST with the app secret: X-Hub-Signature-256 = sha256=HMAC(body). */
export function validMetaSignature(raw: string, header: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex"));
  const got = Buffer.from(header.slice(7));
  return expected.length === got.length && timingSafeEqual(expected, got);
}
