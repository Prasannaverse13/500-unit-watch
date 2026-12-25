import { CATEGORIES, CYCLES, cleanBill } from "@/lib/billShape";
import { UnreadableError, extract } from "@/lib/docai";
import { errorResponse } from "@/lib/sarvam";

// Document AI (Sarvam Vision): turn a photo of any bill, SMS or app screenshot
// into a bill the phone can watch: who, how much, when, how often.
export const maxDuration = 60;

const schema = {
  type: "object",
  properties: {
    name: { type: "string", description: "Short name of the company or service, e.g. 'TNEB Electricity', 'Jio Postpaid', 'Netflix', 'HDFC Credit Card', 'LIC Premium'." },
    category: { type: "string", enum: [...CATEGORIES], description: "What kind of bill this is." },
    amount: { type: "number", description: "Total amount payable now in rupees (the 'Total amount due' / 'Amount payable' / plan price). Not the minimum due." },
    due_date: { type: "string", description: "Last date to pay or the next renewal date, as YYYY-MM-DD." },
    cycle: { type: "string", enum: [...CYCLES], description: "How often this bill comes. Tamil Nadu electricity bills are bimonthly." },
    subscription: { type: "boolean", description: "True if it renews by itself (streaming, music, app or gym subscriptions); false for utility bills, cards, loans." },
    late_fee: { type: "number", description: "Late payment fee in rupees if printed on the bill." },
    units: { type: "number", description: "Electricity bills only: units (kWh) consumed in this billing period." },
    meter_reading: { type: "number", description: "Electricity bills only: present / current meter reading in kWh." },
    is_bill: { type: "boolean", description: "True if the image is a bill, payment reminder, SMS about a payment, or a subscription screen." },
  },
};

export async function POST(req: Request) {
  try {
    const file = (await req.formData()).get("photo");
    if (!(file instanceof File)) return Response.json({ error: "No photo uploaded." }, { status: 400 });

    const { result, annotations } = await extract<Record<string, unknown>>(
      file,
      schema,
      "This is an Indian household bill, a payment SMS, or a screenshot of a subscription (for example TNEB/TNPDCL electricity, Jio/Airtel, ACT Fibernet, credit card statement, LIC, Netflix, Hotstar). Read amounts in rupees as plain numbers. Dates as YYYY-MM-DD.",
    );
    if (result.is_bill === false)
      return Response.json({ error: "This doesn't look like a bill. Try a clearer photo of the bill or SMS.", code: "unreadable" }, { status: 422 });

    const bill = cleanBill(result);
    if (!bill.name && !bill.amount)
      return Response.json({ error: "Couldn't find a name or amount in this photo.", code: "unreadable" }, { status: 422 });

    return Response.json({ bill, confidence: annotations.amount?.confidence ?? null });
  } catch (e) {
    if (e instanceof UnreadableError) return Response.json({ error: e.message, code: "unreadable" }, { status: 422 });
    return errorResponse(e);
  }
}
