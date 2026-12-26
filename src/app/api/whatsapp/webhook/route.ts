import { createHmac, timingSafeEqual } from "node:crypto";

import { HELP, readPhotoReply, say } from "@/lib/readPhoto";
import { basicAuth } from "@/lib/twilio";

// Twilio calls this (Meta uses /api/whatsapp/meta) when someone messages the Kaval WhatsApp number.
// - A photo of a bill or meter → Sarvam Document AI reads it → reply with what we found.
// - Anything else → a short Tamil + English help message.
// Every message also opens WhatsApp's 24-hour window, so the app's alerts can reach them.
export const maxDuration = 60;

const xml = (s: string) => s.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!);
const reply = (text: string) =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?><Response><Message>${xml(text)}</Message></Response>`, { headers: { "content-type": "text/xml" } });

/** Twilio signs each webhook with the auth token: HMAC-SHA1 over URL + sorted params. */
function validSignature(req: Request, params: URLSearchParams) {
  const token = process.env.TWILIO_AUTH_TOKEN;
  const sig = req.headers.get("x-twilio-signature");
  if (!token || !sig) return false;
  const url = process.env.PUBLIC_BASE_URL ? `${process.env.PUBLIC_BASE_URL.replace(/\/$/, "")}/api/whatsapp/webhook` : req.url;
  const data = url + [...params.keys()].sort().map((k) => k + params.get(k)).join("");
  const expected = createHmac("sha1", token).update(data).digest("base64");
  return expected.length === sig.length && timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
}

export async function POST(req: Request) {
  const params = new URLSearchParams(await req.text());
  if (!validSignature(req, params)) return new Response("Forbidden", { status: 403 });

  const n = Number(params.get("NumMedia") ?? 0);
  const type = params.get("MediaContentType0") ?? "";
  if (n < 1 || !/^image\/(jpeg|png)$/.test(type)) return reply(say(HELP, null));

  try {
    // Twilio media URLs may require the account's basic auth.
    const media = await fetch(params.get("MediaUrl0")!, { headers: { authorization: basicAuth() }, redirect: "follow" });
    const file = new File([await media.blob()], `wa.${type.endsWith("png") ? "png" : "jpg"}`, { type });
    return reply(await readPhotoReply(file));
  } catch (e) {
    console.error("[whatsapp webhook]", e);
    return reply("ஏதோ தவறு நடந்தது. சிறிது நேரம் கழித்து முயலுங்கள்.\nSomething went wrong. Please try again soon.");
  }
}
