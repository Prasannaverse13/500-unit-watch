import "server-only";

import { CATEGORIES, type CleanBill, cleanBill } from "@/lib/billShape";
import { UnreadableError, extract } from "@/lib/docai";

/** Shared by both WhatsApp webhooks: read a bill or meter photo with Document AI and write the reply. */
export const HELP =
  "வணக்கம்! நான் காவல் 🛡️\nபில், SMS அல்லது மின் மீட்டரின் புகைப்படத்தை அனுப்புங்கள். நான் படித்துச் சொல்கிறேன்.\n\nHi! I'm Kaval. Send a photo of any bill, payment SMS or your electricity meter and I'll read it for you.";

export const ADDED = "\n\n📲 காவல் ஆப்பில் சேர்க்கப்பட்டது. Added to your Kaval app.";

/** Read the photo; `bill` is set when there's something worth saving in the app. */
export async function readPhoto(file: File): Promise<{ reply: string; bill?: CleanBill }> {
  try {
    const { result } = await extract<Record<string, unknown>>(
      file,
      {
        type: "object",
        properties: {
          name: { type: "string", description: "Company or service name." },
          category: { type: "string", enum: [...CATEGORIES], description: "What kind of bill this is." },
          amount: { type: "number", description: "Total amount payable in rupees." },
          due_date: { type: "string", description: "Due or renewal date, YYYY-MM-DD." },
          meter_reading: { type: "number", description: "If this is an electricity meter display or bill: the kWh reading." },
        },
      },
      "An Indian household bill, payment SMS, subscription screenshot, or an electricity meter display.",
    );
    const b = cleanBill(result);
    if (b.meterReading && !b.amount)
      return { bill: b, reply: `மீட்டர் அளவு: ${b.meterReading} kWh ✅\nMeter reading: ${b.meterReading} kWh. Add it in the Kaval app to see your 500-unit forecast.` };
    if (!b.name && !b.amount) return { reply: "புகைப்படம் தெளிவாக இல்லை. மீண்டும் அனுப்புங்கள்.\nI couldn't read that. Please send a clearer photo." };
    const amt = b.amount ? `₹${Math.round(b.amount).toLocaleString("en-IN")}` : "";
    const due = b.nextDue ? ` · ${b.nextDue}` : "";
    return {
      bill: b,
      reply: `${b.name ?? "Bill"} ${amt}${due} ✅\nகாவல் ஆப்பில் சேர்த்தால், கட்ட வேண்டிய நாளுக்கு முன் நினைவூட்டுவோம்.\nAdd it in Kaval and we'll remind you before it's due.`,
    };
  } catch (e) {
    if (e instanceof UnreadableError) return { reply: "புகைப்படத்தைப் படிக்க முடியவில்லை. மீண்டும் முயலுங்கள்.\nCouldn't read the photo. Please try again." };
    console.error("[whatsapp photo]", e);
    return { reply: "ஏதோ தவறு நடந்தது. சிறிது நேரம் கழித்து முயலுங்கள்.\nSomething went wrong. Please try again soon." };
  }
}

/** The Twilio webhook only needs the reply text. */
export const readPhotoReply = async (file: File) => (await readPhoto(file)).reply;
