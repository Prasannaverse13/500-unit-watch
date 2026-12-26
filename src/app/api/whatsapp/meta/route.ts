import { after } from "next/server";

import { addToInbox, linkPhone } from "@/lib/household";
import { ADDED, HELP, readPhoto } from "@/lib/readPhoto";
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

const LINKED =
  "இணைக்கப்பட்டது ✅ இனி காவல் எச்சரிக்கைகள் குரல் பதிவுடன் இங்கே வரும். பில் புகைப்படம் அனுப்பினால் ஆப்பில் தானாகச் சேரும்.\n\nConnected ✅ Kaval alerts will come here with a voice note. Bill photos you send here go straight into the app.";
const BAD_CODE = "இந்தக் குறியீடு சரியில்லை. ஆப்பில் உள்ள குறியீட்டைச் சரிபாருங்கள்.\nThat code didn't match. Check the code in the Kaval app (Me → Family).";
const NOT_LINKED = "\n\nTip: Kaval ஆப்பில் Family → Connect WhatsApp தட்டினால், இங்கே அனுப்பும் பில்கள் ஆப்பில் தானாகச் சேரும்.";

async function handle(m: Incoming) {
  const code = m.type === "text" ? m.text?.body?.trim().match(/^kaval\s*[:#-]?\s*([a-z0-9]{6})$/i)?.[1] : undefined;
  if (code) return void (await sendWhatsApp(m.from, { body: (await linkPhone(code, m.from)) ? LINKED : BAD_CODE }));
  if (m.type !== "image" || !m.image) return void (await sendWhatsApp(m.from, { body: HELP }));

  const { blob, type } = await metaMedia(m.image.id);
  if (!/^image\/(jpeg|png)$/.test(type)) return void (await sendWhatsApp(m.from, { body: HELP }));
  const file = new File([blob], `wa.${type.endsWith("png") ? "png" : "jpg"}`, { type });
  const { reply, bill } = await readPhoto(file);

  let body = reply;
  if (bill) {
    const saved = await addToInbox(m.from, bill.meterReading && !bill.amount ? { meterReading: bill.meterReading } : { bill });
    body = saved ? reply.split("\n")[0] + ADDED : reply + NOT_LINKED;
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
