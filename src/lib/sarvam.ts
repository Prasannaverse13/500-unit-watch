import "server-only";
import { SarvamAIClient } from "sarvamai";

// One shared client. The key never reaches the browser: every Sarvam call
// goes through the API routes in src/app/api.
let client: SarvamAIClient | null = null;

export function sarvam(): SarvamAIClient {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new MissingKeyError();
  client ??= new SarvamAIClient({ apiSubscriptionKey: key });
  return client;
}

export class MissingKeyError extends Error {
  constructor() {
    super("SARVAM_API_KEY is not set. Add it to .env.local (see README).");
  }
}

/**
 * Sarvam 105B with reasoning switched off. The API turns reasoning off when
 * reasoning_effort is null, but the SDK drops null fields, so this one call
 * goes over plain HTTP. Used for short writing tasks where reasoning would
 * use the whole token budget before any answer is written.
 */
export async function chatNoReasoning(body: {
  messages: { role: "system" | "user" | "assistant"; content: string }[];
  temperature?: number;
  max_tokens?: number;
}): Promise<string> {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new MissingKeyError();
  const res = await fetch("https://api.sarvam.ai/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", "api-subscription-key": key },
    body: JSON.stringify({ model: "sarvam-105b", reasoning_effort: null, ...body }),
    signal: AbortSignal.timeout(45_000),
  });
  const json = (await res.json().catch(() => ({}))) as {
    choices?: { message?: { content?: string | null } }[];
    error?: { message?: string };
  };
  if (!res.ok) throw Object.assign(new Error(json.error?.message ?? `Sarvam chat failed (${res.status})`), { statusCode: res.status, body: json });
  return json.choices?.[0]?.message?.content ?? "";
}

export function errorResponse(e: unknown) {
  if (e instanceof MissingKeyError) {
    return Response.json({ error: e.message, code: "missing_key" }, { status: 503 });
  }
  const err = e as { statusCode?: number; body?: unknown; message?: string };
  console.error("[sarvam]", err.statusCode, err.body ?? err.message);
  const status = err.statusCode && err.statusCode >= 400 ? err.statusCode : 500;
  const message =
    status === 402
      ? "Sarvam credits are used up for this key."
      : status === 401 || status === 403
        ? "The Sarvam API key was rejected."
        : status === 429
          ? "Too many requests to Sarvam. Try again in a few seconds."
          : ((err.body as { error?: { message?: string } } | undefined)?.error?.message ??
            err.message?.split("\n")[0] ??
            "Sarvam request failed.");
  return Response.json({ error: message, code: "sarvam_error" }, { status });
}

export const TAMIL_VOICE = "meenakshi_ta_narration"; // Bulbul v4-flash Tamil persona
export const ENGLISH_VOICE = "ishita_en_customer";
