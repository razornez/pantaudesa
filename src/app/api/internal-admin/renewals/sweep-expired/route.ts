import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleApiError } from "@/lib/api-error";
import { requireInternalAdminSession } from "@/lib/auth/internal-admin";
import { expireOverdueMembers } from "@/lib/admin-claim/renewal-sweep";

// POST /api/internal-admin/renewals/sweep-expired
// Manual run of the same sweep that /api/cron/renewals does every day.
export async function POST(req: NextRequest) {
  try {
    const adminSession = await requireInternalAdminSession();
    if (adminSession instanceof NextResponse) return adminSession;

    if (!db) {
      return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
    }

    const now = new Date();
    const result = await expireOverdueMembers({
      actorUserId: adminSession.userId,
      actorRole: "INTERNAL_ADMIN",
      ipAddress: req.headers.get("x-forwarded-for") ?? undefined,
      userAgent: req.headers.get("user-agent") ?? undefined,
    }, now);

    return NextResponse.json({ ok: true, ...result, sweepRunAt: now.toISOString() });
  } catch (err) {
    return handleApiError(err, "POST /api/internal-admin/renewals/sweep-expired");
  }
}
