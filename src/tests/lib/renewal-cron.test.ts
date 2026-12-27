import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const DAY = 86_400_000;
const mocks = vi.hoisted(() => ({
  members: [] as { id: string; userId: string; desaId: string; status: string; renewalDueAt: Date }[],
  notifications: [] as { userId: string; createdAt: Date }[],
  reminder: vi.fn(async () => ({ ok: true })),
  expired: vi.fn(async () => ({ ok: true })),
}));

vi.mock("@/lib/admin-claim/audit", () => ({ writeAuditEvent: async () => undefined }));
vi.mock("@/lib/email/admin-claim-email", () => ({
  sendRenewalReminderEmail: mocks.reminder,
  sendRenewalExpiredEmail: mocks.expired,
}));
vi.mock("@/lib/db", () => ({
  db: {
    desaAdminMember: {
      findMany: async ({ where }: { where: { renewalDueAt: { lt?: Date; gte?: Date; lte?: Date } } }) => {
        const due = where.renewalDueAt;
        return mocks.members
          .filter((m) => m.status === "VERIFIED"
            && (!due.lt || m.renewalDueAt < due.lt) && (!due.gte || m.renewalDueAt >= due.gte) && (!due.lte || m.renewalDueAt <= due.lte))
          .map((m) => ({ ...m, desa: { nama: "Desa" }, user: { email: "a@example.id" } }));
      },
      updateMany: async ({ where, data }: { where: { id: string }; data: object }) => {
        Object.assign(mocks.members.find((m) => m.id === where.id)!, data);
        return { count: 1 };
      },
    },
    adminDesaNotification: {
      findFirst: async ({ where }: { where: { userId: string; createdAt: { gte: Date } } }) =>
        mocks.notifications.find((n) => n.userId === where.userId && n.createdAt >= where.createdAt.gte) ?? null,
      create: async ({ data }: { data: { userId: string } }) => {
        mocks.notifications.push({ userId: data.userId, createdAt: new Date() });
      },
    },
  },
}));

import { GET } from "@/app/api/cron/renewals/route";

const run = (authorization?: string) =>
  GET(new Request("http://test/api/cron/renewals", { headers: authorization ? { authorization } : {} }));
const member = (id: string, days: number) =>
  ({ id, userId: id, desaId: "d1", status: "VERIFIED", renewalDueAt: new Date(Date.now() + days * DAY) });

beforeEach(() => {
  mocks.members = [];
  mocks.notifications = [];
  vi.clearAllMocks();
  vi.stubEnv("CRON_SECRET", "s3cret");
});
afterEach(() => vi.unstubAllEnvs());

describe("GET /api/cron/renewals", () => {
  it("refuses a missing or wrong secret, and every call when no secret is set", async () => {
    mocks.members = [member("late", -1)];
    expect((await run()).status).toBe(401);
    expect((await run("Bearer nope")).status).toBe(401);
    vi.stubEnv("CRON_SECRET", "");
    expect((await run("Bearer ")).status).toBe(401);
    expect(mocks.members[0].status).toBe("VERIFIED");
  });

  it("expires overdue admins only and reminds the ones due within 30 days once", async () => {
    mocks.members = [member("late", -1), member("soon", 20), member("far", 90)];
    expect(await (await run("Bearer s3cret")).json()).toMatchObject({ ok: true, expired: 1, reminded: 1 });
    expect(mocks.members.map((m) => m.status)).toEqual(["EXPIRED", "VERIFIED", "VERIFIED"]);

    expect(await (await run("Bearer s3cret")).json()).toMatchObject({ expired: 0, reminded: 0 });
    expect(mocks.reminder).toHaveBeenCalledTimes(1);
  });

  it("reminds again in the last week", async () => {
    mocks.members = [member("soon", 5)];
    mocks.notifications = [{ userId: "soon", createdAt: new Date(Date.now() - 20 * DAY) }];
    expect(await (await run("Bearer s3cret")).json()).toMatchObject({ reminded: 1 });
  });
});
