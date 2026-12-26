import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleApiError } from "@/lib/api-error";
import { verifyTokenHash, isTokenExpired } from "@/lib/admin-claim/token";
import { writeAuditEvent } from "@/lib/admin-claim/audit";
import { AUDIT_EVENT } from "@/lib/admin-claim/audit-events";
import { CLEARED_CLAIM_PROOF } from "@/lib/admin-claim/status";

// Magic-link email verification callback — no auth required.
// On success: claim → IN_REVIEW only. No AdminDesaMember is created here.
// LIMITED membership only comes from invite by a VERIFIED admin.
export async function GET(req: NextRequest) {
  try {
    if (!db) {
      return NextResponse.redirect(new URL("/profil/klaim-admin-desa?error=service_unavailable", req.url));
    }

    const { searchParams } = req.nextUrl;
    const rawToken = searchParams.get("token");
    const claimId = searchParams.get("claimId");

    if (!rawToken || !claimId) {
      return NextResponse.redirect(new URL("/profil/klaim-admin-desa?error=invalid_link", req.url));
    }

    const claim = await db.desaAdminClaim.findUnique({
      where: { id: claimId },
      select: {
        id: true,
        userId: true,
        desaId: true,
        status: true,
        tokenHash: true,
        tokenExpiresAt: true,
        method: true,
      },
    });

    // The method check stops a website token, which the user can see, from being used as an email link.
    if (!claim || !claim.tokenHash || claim.status !== "PENDING" || claim.method !== "OFFICIAL_EMAIL") {
      return NextResponse.redirect(new URL("/profil/klaim-admin-desa?error=invalid_token", req.url));
    }

    if (isTokenExpired(claim.tokenExpiresAt)) {
      await writeAuditEvent({
        eventType: AUDIT_EVENT.EMAIL_TOKEN_EXPIRED,
        desaId: claim.desaId,
        actorUserId: claim.userId,
        claimId,
        method: "OFFICIAL_EMAIL",
      });
      return NextResponse.redirect(new URL("/profil/klaim-admin-desa?error=token_expired", req.url));
    }

    if (!verifyTokenHash(rawToken, claim.tokenHash)) {
      await writeAuditEvent({
        eventType: AUDIT_EVENT.EMAIL_TOKEN_INVALID,
        desaId: claim.desaId,
        actorUserId: claim.userId,
        claimId,
        method: "OFFICIAL_EMAIL",
      });
      return NextResponse.redirect(new URL("/profil/klaim-admin-desa?error=invalid_token", req.url));
    }

    // Transition: PENDING → IN_REVIEW. No member record created — LIMITED only comes from invite.
    // The filter repeats every check above, so evidence changed meanwhile is not approved.
    const moved = await db.desaAdminClaim.updateMany({
      where: { id: claimId, status: "PENDING", method: "OFFICIAL_EMAIL", tokenHash: claim.tokenHash },
      data: { ...CLEARED_CLAIM_PROOF, status: "IN_REVIEW", verifiedAt: new Date() },
    });
    if (moved.count === 0) {
      return NextResponse.redirect(new URL("/profil/klaim-admin-desa?error=invalid_token", req.url));
    }

    await writeAuditEvent({
      eventType: AUDIT_EVENT.EMAIL_TOKEN_VERIFIED,
      desaId: claim.desaId,
      actorUserId: claim.userId,
      claimId,
      method: "OFFICIAL_EMAIL",
      previousStatus: claim.status,
      nextStatus: "IN_REVIEW",
    });

    return NextResponse.redirect(new URL("/profil/klaim-admin-desa?verified=email", req.url));
  } catch (err) {
    return handleApiError(err, "GET /api/admin-claim/verify-email");
  }
}
