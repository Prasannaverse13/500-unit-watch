import { after } from "next/server";

import { HELP, readPhotoReply } from "@/lib/readPhoto";
import { metaMedia, sendWhatsApp, validMetaSignature } from "@/lib/whatsapp";

// Meta's WhatsApp Cloud API calls this when someone messages the Kaval number.
// GET: the one-time webhook check (hub.verify_token must equal WHATSAPP_VERIFY_TOKEN).
// POST: a photo of a bill or meter → Document AI → reply; anything else → help text.
// Meta wants a fast 200, so the reply is sent after the response with after().
export const maxDuration = 60;

export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const ok = q.get("hub.mode") === "subscribe" && !!process.env.WHATSAPP_VERIFY_TOKEN && q.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN;
  return ok ? new Response(q.get("hub.challenge") ?? "") : new Response("Forbidden", { status: 403 });
}

type Incoming = { from: string; type: string; image?: { id: string; mime_type?: string } };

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
        if (m.type !== "image" || !m.image) return void (await sendWhatsApp(m.from, { body: HELP }));
        const { blob, type } = await metaMedia(m.image.id);
        if (!/^image\/(jpeg|png)$/.test(type)) return void (await sendWhatsApp(m.from, { body: HELP }));
        const file = new File([blob], `wa.${type.endsWith("png") ? "png" : "jpg"}`, { type });
        await sendWhatsApp(m.from, { body: await readPhotoReply(file) });
      } catch (e) {
        console.error("[whatsapp meta]", e);
      }
    });
  }
  return new Response("ok");
}
