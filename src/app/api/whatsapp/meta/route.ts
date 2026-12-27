import { after } from "next/server";

import { addToInbox, digits, householdFor, linkPhone } from "@/lib/household";
import { type Lang, scriptLang } from "@/lib/lang";
import { bcp } from "@/lib/lang";
import { ADDED, BAD_CODE, FAILED, HELP, LINKED, NOT_LINKED, SPEND, readPhoto, say } from "@/lib/readPhoto";
import { readVoiceNote } from "@/lib/voiceNote";
import { metaMedia, sendWhatsApp, validMetaSignature, voiceLink } from "@/lib/whatsapp";

// Meta's WhatsApp Cloud API calls this when someone messages the Kaval number.
// GET: the one-time webhook check (hub.verify_token must equal WHATSAPP_VERIFY_TOKEN).
// POST:
// - "KAVAL ABC234" (the code from the app) → join this number to that household.
// - a photo or PDF of a bill, or a meter photo → Document AI → reply, and save it for the app if joined.
// - a voice note → Saaras: a bill said aloud goes to the app; a question gets a text + Bulbul voice answer.
// - anything else → help text.
// Meta wants a fast 200, so the reply is sent after the response with after().
export const maxDuration = 60;

export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const ok = q.get("hub.mode") === "subscribe" && !!process.env.WHATSAPP_VERIFY_TOKEN && q.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN;
  return ok ? new Response(q.get("hub.challenge") ?? "") : new Response("Forbidden", { status: 403 });
}

type Incoming = { from: string; type: string; text?: { body?: string }; image?: { id: string; mime_type?: string }; audio?: { id: string; mime_type?: string; voice?: boolean }; document?: { id: string; mime_type?: string; filename?: string } };

/** The sender's language: the joined household member's, else the script they typed in, else unknown. */
async function langFor(phone: string, text?: string): Promise<Lang | null> {
  const h = await householdFor(phone);
  if (h?.home) {
    const m = h.home.members.find((x) => digits(x.whatsapp) === digits(phone));
    return m?.lang ?? h.home.lang ?? null;
  }
  return text ? scriptLang(text) : null;
}

async function handle(m: Incoming, base: string) {
  const text = m.type === "text" ? m.text?.body?.trim() : undefined;
  const code = text?.match(/^kaval\s*[:#-]?\s*([a-z0-9]{6})$/i)?.[1];
  if (code) {
    const h = await linkPhone(code, m.from);
    return void (await sendWhatsApp(m.from, { body: say(h ? LINKED : BAD_CODE, await langFor(m.from)) }));
  }
  const lang = await langFor(m.from, text);
  if (m.type === "audio" && m.audio) return voiceNote(m.from, m.audio.id, lang, base);
  // A bill arrives as a photo, or as a document: the PDF Airtel or Jio sends, or a photo sent as a file.
  const media = m.type === "image" ? m.image : m.type === "document" ? m.document : undefined;
  if (!media) return void (await sendWhatsApp(m.from, { body: say(HELP, lang) }));

  const { blob, type: rawType } = await metaMedia(media.id);
  const type = rawType.split(";")[0].trim();
  const ext = type === "application/pdf" ? "pdf" : type === "image/png" ? "png" : type === "image/tiff" ? "tiff" : "jpg";
  if (!/^(image\/(jpeg|png|tiff)|application\/pdf)$/.test(type)) return void (await sendWhatsApp(m.from, { body: say(HELP, lang) }));
  const file = new File([blob], `wa.${ext}`, { type });
  const { headline, hint, bill } = await readPhoto(file, lang);

  let body = hint ? `${headline}\n${hint}` : headline;
  if (bill) {
    const saved = await addToInbox(m.from, bill.meterReading && !bill.amount ? { meterReading: bill.meterReading } : { bill });
    body = saved ? `${bill.oneTime && hint ? `${headline}\n${hint}` : headline}\n\n${say(ADDED, lang)}` : `${body}\n\n${say(NOT_LINKED, lang)}`;
  }
  await sendWhatsApp(m.from, { body });
}

/** A voice note: Saaras → a bill for the app, or a spoken answer from the family's bills. */
async function voiceNote(from: string, mediaId: string, lang: Lang | null, base: string) {
  try {
    const { blob, type } = await metaMedia(mediaId);
    const h = await householdFor(from);
    const note = await readVoiceNote(new File([blob], "wa-voice.ogg", { type: type || "audio/ogg" }), h?.home ?? null, lang ?? "ta");
    const l = lang ?? note.lang;
    const heard = `🎙 “${note.transcript.slice(0, 300)}”`;
    if (note.kind === "empty") {
      return void (await sendWhatsApp(from, { body: say({ ta: "குரல் தெளிவாகக் கேட்கவில்லை. மீண்டும் சொல்லுங்கள்.", en: "I couldn't hear that clearly. Please say it again." }, l) }));
    }
    if (note.kind === "bill") {
      const b = note.bill;
      const amt = b.amount ? ` ₹${Math.round(b.amount).toLocaleString("en-IN")}` : "";
      const due = !b.oneTime && b.nextDue ? ` · ${b.nextDue}` : "";
      const line = `${b.name ?? "Bill"}${amt}${due} ✅${b.oneTime ? `\n${say(SPEND, l)}` : ""}`;
      const saved = await addToInbox(from, { bill: b });
      return void (await sendWhatsApp(from, { body: `${heard}\n\n${line}\n\n${say(saved ? ADDED : NOT_LINKED, l)}` }));
    }
    // Answer in the language they spoke in.
    await sendWhatsApp(from, { body: `${heard}\n\n${note.answer}${h ? "" : `\n\n${say(NOT_LINKED, l)}`}` });
    await sendWhatsApp(from, { mediaUrl: voiceLink(base, note.answer, bcp(note.lang)) }).catch((e) => console.error("[whatsapp voice reply]", e));
  } catch (e) {
    console.error("[whatsapp voice note]", e);
    await sendWhatsApp(from, { body: say(FAILED, lang) });
  }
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

  const origin = new URL(req.url).origin;
  // Delivery receipts and status updates carry no messages: nothing to do.
  for (const m of messages) {
    after(async () => {
      try {
        await handle(m, origin);
      } catch (e) {
        console.error("[whatsapp meta]", e);
      }
    });
  }
  return new Response("ok");
}
