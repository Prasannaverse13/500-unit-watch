import { createHmac, timingSafeEqual } from "node:crypto";

import { cleanBill } from "@/lib/billShape";
import { UnreadableError, extract } from "@/lib/docai";
import { basicAuth } from "@/lib/twilio";

// Twilio calls this when someone messages the Kaval WhatsApp number.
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

const HELP =
  "வணக்கம்! நான் காவல் 🛡️\nபில், SMS அல்லது மின் மீட்டரின் புகைப்படத்தை அனுப்புங்கள். நான் படித்துச் சொல்கிறேன்.\n\nHi! I'm Kaval. Send a photo of any bill, payment SMS or your electricity meter and I'll read it for you.";

export async function POST(req: Request) {
  const params = new URLSearchParams(await req.text());
  if (!validSignature(req, params)) return new Response("Forbidden", { status: 403 });

  const n = Number(params.get("NumMedia") ?? 0);
  const type = params.get("MediaContentType0") ?? "";
  if (n < 1 || !/^image\/(jpeg|png)$/.test(type)) return reply(HELP);

  try {
    // Twilio media URLs may require the account's basic auth.
    const media = await fetch(params.get("MediaUrl0")!, { headers: { authorization: basicAuth() }, redirect: "follow" });
    const blob = await media.blob();
    const file = new File([blob], `wa.${type.endsWith("png") ? "png" : "jpg"}`, { type });

    const { result } = await extract<Record<string, unknown>>(
      file,
      {
        type: "object",
        properties: {
          name: { type: "string", description: "Company or service name." },
          amount: { type: "number", description: "Total amount payable in rupees." },
          due_date: { type: "string", description: "Due or renewal date, YYYY-MM-DD." },
          meter_reading: { type: "number", description: "If this is an electricity meter display or bill: the kWh reading." },
        },
      },
      "An Indian household bill, payment SMS, subscription screenshot, or an electricity meter display.",
    );
    const b = cleanBill(result);
    if (b.meterReading && !b.amount)
      return reply(`மீட்டர் அளவு: ${b.meterReading} kWh ✅\nMeter reading: ${b.meterReading} kWh. Add it in the Kaval app to see your 500-unit forecast.`);
    if (!b.name && !b.amount) return reply("புகைப்படம் தெளிவாக இல்லை. மீண்டும் அனுப்புங்கள்.\nI couldn't read that. Please send a clearer photo.");
    const amt = b.amount ? `₹${Math.round(b.amount).toLocaleString("en-IN")}` : "";
    const due = b.nextDue ? ` · ${b.nextDue}` : "";
    return reply(`${b.name ?? "Bill"} ${amt}${due} ✅\nகாவல் ஆப்பில் சேர்த்தால், கட்ட வேண்டிய நாளுக்கு முன் நினைவூட்டுவோம்.\nAdd it in Kaval and we'll remind you before it's due.`);
  } catch (e) {
    if (e instanceof UnreadableError) return reply("புகைப்படத்தைப் படிக்க முடியவில்லை. மீண்டும் முயலுங்கள்.\nCouldn't read the photo. Please try again.");
    console.error("[whatsapp webhook]", e);
    return reply("ஏதோ தவறு நடந்தது. சிறிது நேரம் கழித்து முயலுங்கள்.\nSomething went wrong. Please try again soon.");
  }
}
