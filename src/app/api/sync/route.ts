import { after } from "next/server";

import { DbConfigError } from "@/lib/db";
import { type Snapshot, deleteHousehold, kavalNumber, openHousehold, sendAlerts, syncHousehold } from "@/lib/household";
import { publicBase } from "@/lib/twilio";

// The app's two-way link with WhatsApp (only after "Connect WhatsApp" in the app).
// POST {id, secret, home, ack}: store the latest bills, return the join code, the
//   numbers that joined, and bills sent on WhatsApp that the app hasn't saved yet.
//   New urgent traps go out on WhatsApp right away (the daily cron catches the rest).
// DELETE {id, secret}: disconnect and delete everything the server holds.
export const maxDuration = 30;

type Body = { id?: string; secret?: string; home?: Snapshot; ack?: string[] };

async function open(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  const h = await openHousehold(String(body.id ?? ""), String(body.secret ?? ""));
  return { body, h };
}

const fail = (e: unknown) => {
  if (e instanceof DbConfigError) return Response.json({ error: e.message, code: "no_db" }, { status: 503 });
  console.error("[sync]", e);
  return Response.json({ error: "Sync failed. Please try again." }, { status: 500 });
};

export async function POST(req: Request) {
  try {
    const { body, h } = await open(req);
    if (!h) return Response.json({ error: "This phone's sync key doesn't match." }, { status: 403 });
    if (!body.home || !Array.isArray(body.home.bills)) return Response.json({ error: "Nothing to sync." }, { status: 400 });
    if (JSON.stringify(body.home).length > 200_000) return Response.json({ error: "Too much data." }, { status: 413 });

    const next = await syncHousehold(h, body.home, Array.isArray(body.ack) ? body.ack.map(String) : []);
    const base = publicBase(req);
    after(() => sendAlerts(next, base).catch((e) => console.error("[sync alerts]", e)));

    return Response.json({ code: next.code, kaval: kavalNumber(), phones: next.phones, inbox: next.inbox });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const { h } = await open(req);
    if (!h) return Response.json({ error: "This phone's sync key doesn't match." }, { status: 403 });
    await deleteHousehold(h);
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
