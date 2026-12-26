import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashToken } from "@/lib/admin-claim/token";

const state = vi.hoisted(() => ({ claim: {} as Record<string, unknown> }));

vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: "u1", email: "u1@example.id" } }) }));
vi.mock("@/lib/admin-claim/audit", () => ({ writeAuditEvent: async () => undefined }));
vi.mock("@/lib/email/admin-claim-email", () => ({
  sendAdminClaimMagicLink: async () => ({ ok: true }),
  sendDesaEmailOtp: async () => ({ ok: true }),
}));
vi.mock("@/lib/admin-claim/website-token", async (original) => ({
  ...(await original<typeof import("@/lib/admin-claim/website-token")>()),
  checkWebsiteForToken: async () => ({ found: true, blocked: false }),
}));
vi.mock("@/lib/db", () => ({
  db: {
    desa: { findUnique: async () => ({ id: "d1", nama: "Desa" }), findFirst: async () => ({ id: "d1", nama: "Desa" }) },
    desaAdminMember: { count: async () => 0, findFirst: async () => null, findMany: async () => [] },
    desaAdminClaim: {
      findUnique: async () => ({ ...state.claim }),
      findMany: async () => [],
      // The submit route also looks for REJECTED claims and claims on other desa.
      findFirst: async ({ where }: { where: { status?: unknown } }) => (where.status ? null : { ...state.claim }),
      update: async ({ data }: { data: object }) => Object.assign(state.claim, data),
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: object }) => {
        if (Object.entries(where).some(([key, value]) => state.claim[key] !== value)) return { count: 0 };
        Object.assign(state.claim, data);
        return { count: 1 };
      },
    },
  },
}));

import { POST as submit } from "@/app/api/admin-claim/submit/route";
import { POST as emailToken } from "@/app/api/admin-claim/generate-email-token/route";
import { POST as websiteToken } from "@/app/api/admin-claim/generate-website-token/route";
import { POST as checkWebsite } from "@/app/api/admin-claim/check-website-token/route";
import { GET as verifyEmail } from "@/app/api/admin-claim/verify-email/route";

const post = (body: unknown) => new NextRequest("http://test/api", { method: "POST", body: JSON.stringify(body) });
const openLink = (token: string) => verifyEmail(new NextRequest(`http://test/api?claimId=id1&token=${token}`));

beforeEach(() => {
  state.claim = {
    id: "id1", userId: "u1", desaId: "d1", desa: { nama: "Desa" }, status: "PENDING", method: "OFFICIAL_EMAIL",
    officialEmail: "penipu@example.com", websiteUrl: null, verifiedAt: null, otpHash: null, otpExpiresAt: null,
    tokenHash: hashToken("raw"), tokenExpiresAt: new Date(Date.now() + 60_000),
  };
});

describe("claim evidence", () => {
  it("moves a pending claim to review through the email link", async () => {
    await openLink("raw");
    expect(state.claim).toMatchObject({ status: "IN_REVIEW", tokenHash: null });
    expect(state.claim.verifiedAt).toBeInstanceOf(Date);
  });

  it("needs a new verification when the email changes after verification", async () => {
    Object.assign(state.claim, { status: "IN_REVIEW", verifiedAt: new Date(), otpHash: "old" });
    const response = await submit(post({ desaId: "d1", method: "OFFICIAL_EMAIL", officialEmail: "resmi@desa.go.id" }));
    expect(response.status).toBe(200);
    expect(state.claim).toMatchObject({
      status: "PENDING", officialEmail: "resmi@desa.go.id", verifiedAt: null, otpHash: null, tokenHash: null,
    });
  });

  it("keeps the review when the same evidence is sent again", async () => {
    Object.assign(state.claim, { status: "IN_REVIEW", verifiedAt: new Date() });
    await submit(post({ desaId: "d1", method: "OFFICIAL_EMAIL", officialEmail: "penipu@example.com" }));
    expect(state.claim.status).toBe("IN_REVIEW");
    expect(state.claim.verifiedAt).toBeInstanceOf(Date);
  });

  it.each(["REJECTED", "APPROVED", "IN_REVIEW"])("does not restart verification of a %s claim", async (status) => {
    Object.assign(state.claim, { status });
    expect((await emailToken(post({ claimId: "id1", officialEmail: "x@desa.go.id" }))).status).toBe(409);
    expect((await websiteToken(post({ claimId: "id1", websiteUrl: "https://desa.go.id" }))).status).toBe(409);
    await openLink("raw");
    expect(state.claim).toMatchObject({ status, officialEmail: "penipu@example.com" });

    Object.assign(state.claim, { method: "WEBSITE_TOKEN", websiteUrl: "https://desa.go.id" });
    expect((await checkWebsite(post({ claimId: "id1", rawToken: "raw" }))).status).toBe(409);
    expect(state.claim.status).toBe(status);
  });

  it("does not accept a website token as an email link", async () => {
    const { rawToken, instruction, tokenPayload } = await (await websiteToken(post({ claimId: "id1", websiteUrl: "https://desa.go.id" }))).json();
    expect(instruction).toContain(tokenPayload); // following the instruction must satisfy the checker
    await openLink(rawToken);
    expect(state.claim.status).toBe("PENDING");

    expect((await checkWebsite(post({ claimId: "id1", rawToken }))).status).toBe(200);
    expect(state.claim.status).toBe("IN_REVIEW");
  });

  it("drops an earlier OTP when a link is sent to another email", async () => {
    state.claim.otpHash = "code-sent-to-old-address";
    await emailToken(post({ claimId: "id1", officialEmail: "resmi@desa.go.id" }));
    expect(state.claim).toMatchObject({ officialEmail: "resmi@desa.go.id", otpHash: null });
  });
});
