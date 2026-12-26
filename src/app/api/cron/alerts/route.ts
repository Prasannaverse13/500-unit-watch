import { allHouseholds, getHousehold, sendAlerts } from "@/lib/household";

// Every morning (vercel.json crons, 9:00 IST): send each connected household the
// traps it hasn't been told about yet, on WhatsApp with a voice note, even when
// nobody has opened the app. Vercel calls this with "Authorization: Bearer CRON_SECRET".
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });

  const base = process.env.PUBLIC_BASE_URL?.replace(/\/$/, "") ?? null;
  let households = 0;
  let sent = 0;
  let failed = 0;
  for (const id of await allHouseholds()) {
    const h = await getHousehold(id);
    if (!h) continue;
    households++;
    const r = await sendAlerts(h, base).catch((e) => {
      console.error("[cron alerts]", id, e);
      return { sent: 0, failed: 1 };
    });
    sent += r.sent;
    failed += r.failed;
  }
  return Response.json({ households, sent, failed });
}
