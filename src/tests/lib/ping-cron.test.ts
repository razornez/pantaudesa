import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findFirst: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { desa: { findFirst: mocks.findFirst } } }));
vi.mock("@sentry/nextjs", () => ({ captureException: mocks.captureException }));

import { GET } from "@/app/api/cron/ping/route";

beforeEach(() => vi.clearAllMocks());

describe("GET /api/cron/ping", () => {
  it("queries the database and answers without returning data", async () => {
    mocks.findFirst.mockResolvedValue({ id: "d1" });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(mocks.findFirst).toHaveBeenCalledTimes(1);
  });

  it("fails and reports to Sentry when the database does not answer", async () => {
    mocks.findFirst.mockRejectedValue(new Error("tenant not found"));
    expect((await GET()).status).toBe(500);
    expect(mocks.captureException).toHaveBeenCalledTimes(1);
  });
});
