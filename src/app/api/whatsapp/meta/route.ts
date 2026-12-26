import { after } from "next/server";

import { addToInbox, digits, householdFor, linkPhone } from "@/lib/household";
import { type Lang, scriptLang } from "@/lib/lang";
import { ADDED, BAD_CODE, HELP, LINKED, NOT_LINKED, readPhoto, say } from "@/lib/readPhoto";
import { metaMedia, sendWhatsApp, validMetaSignature } from "@/lib/whatsapp";

// Meta's WhatsApp Cloud API calls this when someone messages the Kaval number.
// GET: the one-time webhook check (hub.verify_token must equal WHATSAPP_VERIFY_TOKEN).
// POST:
// - "KAVAL ABC234" (the code from the app) → join this number to that household.
// - a photo of a bill or meter → Document AI → reply, and save it for the app if joined.
// - anything else → help text.
// Meta wants a fast 200, so the reply is sent after the response with after().
export const maxDuration = 60;

export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const ok = q.get("hub.mode") === "subscribe" && !!process.env.WHATSAPP_VERIFY_TOKEN && q.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN;
  return ok ? new Response(q.get("hub.challenge") ?? "") : new Response("Forbidden", { status: 403 });
}

type Incoming = { from: string; type: string; text?: { body?: string }; image?: { id: string; mime_type?: string } };

/** The sender's language: the joined household member's, else the script they typed in, else unknown. */
async function langFor(phone: string, text?: string): Promise<Lang | null> {
  const h = await householdFor(phone);
  if (h?.home) {
    const m = h.home.members.find((x) => digits(x.whatsapp) === digits(phone));
    return m?.lang ?? h.home.lang ?? null;
  }
  return text ? scriptLang(text) : null;
}

async function handle(m: Incoming) {
  const text = m.type === "text" ? m.text?.body?.trim() : undefined;
  const code = text?.match(/^kaval\s*[:#-]?\s*([a-z0-9]{6})$/i)?.[1];
  if (code) {
    const h = await linkPhone(code, m.from);
    return void (await sendWhatsApp(m.from, { body: say(h ? LINKED : BAD_CODE, await langFor(m.from)) }));
  }
  const lang = await langFor(m.from, text);
  if (m.type !== "image" || !m.image) return void (await sendWhatsApp(m.from, { body: say(HELP, lang) }));

  const { blob, type } = await metaMedia(m.image.id);
  if (!/^image\/(jpeg|png)$/.test(type)) return void (await sendWhatsApp(m.from, { body: say(HELP, lang) }));
  const file = new File([blob], `wa.${type.endsWith("png") ? "png" : "jpg"}`, { type });
  const { headline, hint, bill } = await readPhoto(file, lang);

  let body = hint ? `${headline}\n${hint}` : headline;
  if (bill) {
    const saved = await addToInbox(m.from, bill.meterReading && !bill.amount ? { meterReading: bill.meterReading } : { bill });
    body = saved ? `${bill.oneTime && hint ? `${headline}\n${hint}` : headline}\n\n${say(ADDED, lang)}` : `${body}\n\n${say(NOT_LINKED, lang)}`;
  }
  await sendWhatsApp(m.from, { body });
}

export async function POST(req: Request) {
  const raw = await req.text();
  if (!validMetaSignature(raw, req.headers.get("x-hub-signature-256"))) return new Response("Forbidden", { status: 403 });

  let messages: Incoming[] = [];
  try {
    const body = JSON.parse(raw) as { entry?: { changes?: { value?: { messages?: Incoming[] } }[] }[] };
    messages = body.entry?.flatMap((e) => e.changes?.flatMap((c) => c.value?.messages ?? []) ?? []) ?? [];
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  // Delivery receipts and status updates carry no messages: nothing to do.
  for (const m of messages) {
    after(async () => {
      try {
        await handle(m);
      } catch (e) {
        console.error("[whatsapp meta]", e);
      }
    });
  }
  return new Response("ok");
}
