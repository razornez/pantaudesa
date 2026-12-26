import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { expireOverdueMembers, sendRenewalReminders } from "@/lib/admin-claim/renewal-sweep";
import { handleApiError } from "@/lib/api-error";

export const maxDuration = 60;

const digest = (value: string) => createHash("sha256").update(value).digest();

// Called daily by Vercel Cron (vercel.json), which sends CRON_SECRET as a bearer token.
// Without CRON_SECRET every call is refused, so nobody loses access by accident.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const header = req.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(header), digest(`Bearer ${secret}`))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const actor = { actorRole: "SYSTEM" as const };
    const expired = await expireOverdueMembers(actor);
    const reminders = await sendRenewalReminders(actor);
    return NextResponse.json({ ok: true, ...expired, ...reminders });
  } catch (err) {
    return handleApiError(err, "GET /api/cron/renewals");
  }
}
