import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

interface Row { id: string; codeHash: string; usedAt: Date | null; attempts: number; createdAt: Date }
const store = vi.hoisted(() => ({ rows: [] as unknown[] }));

vi.mock("@/lib/db", () => {
  const rows = () => store.rows as Row[];
  return {
    db: {
      otpCode: {
        findFirst: async ({ where }: { where: { createdAt?: { gt: Date } } }) =>
          rows().find((r) => !r.usedAt && (!where.createdAt || r.createdAt > where.createdAt.gt)) ?? null,
        findMany: async ({ where }: { where: { createdAt: { gt: Date } } }) =>
          rows().filter((r) => r.createdAt > where.createdAt.gt),
        create: async ({ data }: { data: { codeHash: string } }) => {
          rows().unshift({ id: String(rows().length), usedAt: null, attempts: 0, createdAt: new Date(), ...data });
        },
        updateMany: async ({ where, data }: {
          where: { id: string; attempts?: { lt: number } };
          data: { usedAt?: Date; attempts?: { increment: number } };
        }) => {
          const row = rows().find((r) => r.id === where.id && !r.usedAt && (!where.attempts || r.attempts < where.attempts.lt));
          if (!row) return { count: 0 };
          if (data.attempts) row.attempts += data.attempts.increment;
          if (data.usedAt) row.usedAt = data.usedAt;
          return { count: 1 };
        },
      },
    },
  };
});

import { createOtp, verifyOtp } from "@/lib/otp";

const EMAIL = "warga@example.id";

function addCode(code: string, minutesAgo = 0) {
  store.rows.push({
    id: `c${store.rows.length}`, codeHash: bcrypt.hashSync(code, 4), usedAt: null, attempts: 0,
    createdAt: new Date(Date.now() - minutesAgo * 60_000),
  } satisfies Row);
}

beforeEach(() => { store.rows = []; });

describe("account OTP", () => {
  it("accepts the right code once", async () => {
    addCode("123456");
    expect((await verifyOtp(EMAIL, "123456", "RESET_PIN")).ok).toBe(true);
    expect((await verifyOtp(EMAIL, "123456", "RESET_PIN")).ok).toBe(false);
  });

  it("refuses the right code after five wrong guesses, also when sent in parallel", async () => {
    addCode("123456");
    await Promise.all(["1", "2", "3", "4", "5"].map((d) => verifyOtp(EMAIL, d.repeat(6), "RESET_PIN")));
    expect((await verifyOtp(EMAIL, "123456", "RESET_PIN")).ok).toBe(false);
  });

  it("stops handing out new codes after five in one hour", async () => {
    for (const minutes of [5, 15, 25, 35, 45]) addCode("123456", minutes);
    const blocked = await createOtp(EMAIL, "RESET_PIN");
    expect(blocked.code).toBe("");
    expect(blocked.canResendAt.getTime()).toBeGreaterThan(Date.now());

    store.rows.pop();
    expect((await createOtp(EMAIL, "RESET_PIN")).code).toMatch(/^\d{6}$/);
  });
});
