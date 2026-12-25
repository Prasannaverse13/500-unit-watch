import { UnreadableError, extract } from "@/lib/docai";
import { errorResponse } from "@/lib/sarvam";

// Document AI (Sarvam Vision): read the kWh value off a meter or bill photo.
export const maxDuration = 60;

const schema = {
  type: "object",
  properties: {
    kwh_reading: {
      type: "number",
      description:
        "Cumulative energy reading in kWh shown on the electricity meter display (the large digits, usually labelled kWh). Ignore voltage, current, date, time and meter serial numbers. If the photo is a bill, use the present/current meter reading.",
    },
    display_label: {
      type: "string",
      description: "The label or unit shown next to the reading, such as kWh, KWH, or 'Present reading'.",
    },
    is_meter_or_bill: {
      type: "boolean",
      description: "True if the image shows an electricity meter display or an electricity bill.",
    },
  },
};

export async function POST(req: Request) {
  try {
    const file = (await req.formData()).get("photo");
    if (!(file instanceof File)) return Response.json({ error: "No photo uploaded." }, { status: 400 });

    const { result, annotations, jobId } = await extract<{ kwh_reading: number | null; is_meter_or_bill: boolean }>(
      file,
      schema,
      "This is a photo of a Tamil Nadu household electricity meter (often a 7-segment LCD) or a TNPDCL bill. Return the cumulative kWh reading as a plain number without leading zeros.",
    );
    const reading = typeof result.kwh_reading === "number" ? result.kwh_reading : null;
    if (reading === null || result.is_meter_or_bill === false)
      return Response.json(
        { error: "No meter reading found in this photo. Try a closer, straight photo of the display.", code: "unreadable" },
        { status: 422 },
      );

    return Response.json({ reading, confidence: annotations.kwh_reading?.confidence ?? null, jobId });
  } catch (e) {
    if (e instanceof UnreadableError) return Response.json({ error: e.message, code: "unreadable" }, { status: 422 });
    return errorResponse(e);
  }
}
