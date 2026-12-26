import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ user: null as Record<string, unknown> | null }));

vi.mock("@/lib/send-otp", () => ({ sendOtpEmail: async () => undefined }));
vi.mock("@/lib/pin", () => ({ hashPin: async (pin: string) => `hash:${pin}` }));
vi.mock("@/lib/otp", () => ({
  createOtp: async () => ({ code: "123456", canResendAt: new Date() }),
  verifyOtp: async (_email: string, code: string) => ({ ok: code === "123456", error: "salah" }),
}));
vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: async () => state.user,
      findFirst: async ({ where }: { where: { username: string } }) =>
        where.username === "dipakai" ? { id: "other" } : state.user?.username === where.username ? state.user : null,
      upsert: async ({ update, create }: { update: object; create: object }) => {
        state.user = state.user ? { ...state.user, ...update } : { id: "u1", emailVerified: null, ...create };
      },
      updateMany: async ({ data }: { data: object }) => {
        if (!state.user || state.user.emailVerified) return { count: 0 };
        Object.assign(state.user, data);
        return { count: 1 };
      },
    },
  },
}));

import { POST as register } from "@/app/api/auth/register/route";
import { POST as verify } from "@/app/api/auth/verify-otp/route";

const post = (body: unknown) => new Request("http://test/api", { method: "POST", body: JSON.stringify(body) });
const signUp = (pin: string, username = "budi") =>
  register(post({ nama: "Budi", username, email: "budi@example.id", pin, confirmPin: pin }));
const confirm = (body: object) => verify(post({ email: "budi@example.id", purpose: "REGISTER", ...body }));

beforeEach(() => { state.user = null; });

describe("registration", () => {
  it("can be continued when the code was never entered", async () => {
    await signUp("111111");
    expect((await signUp("222222")).status).toBe(200);
    // Not proven yet: the second caller must not change the stored PIN.
    expect(state.user?.pinHash).toBe("hash:111111");

    expect((await confirm({ code: "123456", pin: "222222" })).status).toBe(200);
    expect(state.user).toMatchObject({ pinHash: "hash:222222", emailVerified: expect.any(Date) });
  });

  it("refuses an email that is already active and a username of someone else", async () => {
    expect((await signUp("111111", "dipakai")).status).toBe(409);
    await signUp("111111");
    await confirm({ code: "123456", pin: "111111" });
    expect((await signUp("222222")).status).toBe(409);
    expect((await confirm({ code: "123456", pin: "222222" })).status).toBe(409);
    expect(state.user?.pinHash).toBe("hash:111111");
  });

  it("needs a PIN and the right code to activate", async () => {
    await signUp("111111");
    expect((await confirm({ code: "123456" })).status).toBe(400);
    expect((await confirm({ code: "000000", pin: "111111" })).status).toBe(400);
    expect(state.user?.emailVerified).toBeNull();
  });
});
