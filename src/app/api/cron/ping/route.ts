import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Called daily by Vercel Cron (vercel.json). Supabase pauses Free projects that see almost
// no database activity for about a week, so this must really reach the database.
// No secret on purpose: it reads one id, returns no data, and must work while CRON_SECRET is
// unset, because setting that secret also turns on automatic expiry of Admin Desa access.
export async function GET() {
  try {
    await db.desa.findFirst({ select: { id: true } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, "GET /api/cron/ping");
  }
}
