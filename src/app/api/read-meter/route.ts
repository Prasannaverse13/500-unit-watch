import { errorResponse, sarvam } from "@/lib/sarvam";

// Document AI (Sarvam Vision): read the kWh value off a meter or bill photo.
export const maxDuration = 60;

const TERMINAL = new Set(["completed", "partially_completed", "failed", "rejected"]);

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
    const form = await req.formData();
    const file = form.get("photo");
    if (!(file instanceof File)) return Response.json({ error: "No photo uploaded." }, { status: 400 });
    if (!/^image\/(jpeg|png)$/.test(file.type))
      return Response.json({ error: "Please upload a JPEG or PNG photo." }, { status: 400 });

    const client = sarvam();
    const data = Buffer.from(await file.arrayBuffer());
    const job = await client.docAi.extract({
      file: [{ data, filename: file.name || "meter.jpg", contentType: file.type }],
      schema: JSON.stringify(schema),
      language: "en-IN",
      auto_orient: true,
      instructions:
        "This is a photo of a Tamil Nadu household electricity meter (often a 7-segment LCD) or a TNPDCL bill. Return the cumulative kWh reading as a plain number without leading zeros.",
    });

    const deadline = Date.now() + 50_000;
    let status = "pending";
    while (Date.now() < deadline) {
      const st = await client.docAi.getStatus(job.job_id);
      status = st.status;
      if (TERMINAL.has(status)) break;
      await new Promise((r) => setTimeout(r, 1500));
    }
    if (status !== "completed" && status !== "partially_completed")
      return Response.json({ error: `Could not read the photo (job ${status}).`, code: "unreadable" }, { status: 422 });

    // Extract results carry `result` and `annotations`; read them without relying on the union tag.
    const res = (await client.docAi.getResults(job.job_id)) as unknown as {
      result?: { kwh_reading?: number | null; is_meter_or_bill?: boolean } | null;
      annotations?: Record<string, { confidence?: number }>;
    };
    const result = res.result ?? {};
    const annotations = res.annotations;
    const reading = typeof result.kwh_reading === "number" ? result.kwh_reading : null;

    if (reading === null || result.is_meter_or_bill === false)
      return Response.json(
        { error: "No meter reading found in this photo. Try a closer, straight photo of the display.", code: "unreadable" },
        { status: 422 },
      );

    return Response.json({
      reading,
      confidence: annotations?.kwh_reading?.confidence ?? null,
      jobId: job.job_id,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
