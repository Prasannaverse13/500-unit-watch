import "server-only";

import { sarvam } from "./sarvam";

const TERMINAL = new Set(["completed", "partially_completed", "failed", "rejected"]);

export class UnreadableError extends Error {}

/**
 * Sarvam Document AI structured extraction: upload, poll until done (max ~50s),
 * return the parsed result plus per-field confidence.
 */
export async function extract<T>(file: File, schema: object, instructions: string) {
  // Bills often arrive as PDFs (Airtel, Jio, banks email them): Document AI reads those too.
  if (!/^(image\/(jpeg|png|tiff)|application\/pdf)$/.test(file.type)) throw new UnreadableError("Please send a photo (JPEG or PNG) or a PDF.");
  const client = sarvam();
  const job = await client.docAi.extract({
    file: [{ data: Buffer.from(await file.arrayBuffer()), filename: file.name || "photo.jpg", contentType: file.type }],
    schema: JSON.stringify(schema),
    language: "en-IN",
    auto_orient: true,
    instructions,
  });

  const deadline = Date.now() + 50_000;
  let status = "pending";
  while (Date.now() < deadline) {
    status = (await client.docAi.getStatus(job.job_id)).status;
    if (TERMINAL.has(status)) break;
    await new Promise((r) => setTimeout(r, 1500));
  }
  if (status !== "completed" && status !== "partially_completed") throw new UnreadableError(`Could not read the photo (job ${status}).`);

  // Extract results carry `result` and `annotations`; read them without relying on the union tag.
  const res = (await client.docAi.getResults(job.job_id)) as unknown as {
    result?: T | null;
    annotations?: Record<string, { confidence?: number }>;
  };
  return { result: (res.result ?? {}) as Partial<T>, annotations: res.annotations ?? {}, jobId: job.job_id };
}
