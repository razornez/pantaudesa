import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findMany: vi.fn(), resolve: vi.fn(), assignment: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: {
    dataDesa: { findMany: mocks.findMany },
    desaDetailTemplateAssignment: { findUnique: mocks.assignment },
  },
}));
vi.mock("@/lib/supabase-admin", () => ({ getSupabaseAdminClient: () => null }));

import { getPublishedTemplateData } from "@/lib/data/village-template-read";
import * as resolver from "@/lib/village-data/template-resolver";

const template = {
  templateId: "t1",
  visibleComponents: [
    { componentId: "c1", componentKey: "demografi", label: "Demografi", fields: [{ fieldKey: "jumlahKK", label: "Jumlah KK" }] },
  ],
  hiddenComponents: [{ componentId: "c2", componentKey: "anggaran", label: "Anggaran", fields: [] }],
} as unknown as resolver.ResolvedTemplate;

beforeEach(() => {
  vi.restoreAllMocks();
  mocks.findMany.mockReset();
  mocks.assignment.mockReset();
});

describe("getPublishedTemplateData", () => {
  it("reads visible components only and keeps the source of each value", async () => {
    vi.spyOn(resolver, "resolveDesaTemplate").mockResolvedValue(template);
    const row = { componentId: "c1", fieldKey: "jumlahKK", valueText: null, sourceTypeCode: null, sourceUrl: null, publishedAt: null };
    mocks.findMany.mockResolvedValue([
      { ...row, valueJson: 20, sourceLabel: "Dukcapil" },
      { ...row, valueJson: 10, sourceLabel: "Lama" },
    ]);
    const data = await getPublishedTemplateData("d1");
    expect(mocks.findMany.mock.calls[0][0].where).toMatchObject({ status: "PUBLISHED", isActive: true, componentId: { in: ["c1"] } });
    expect(data.publishedValues).toEqual({ jumlahKK: 20 });
    expect(data.fieldSources).toEqual([
      { fieldKey: "jumlahKK", fieldLabel: "Jumlah KK", sourceLabel: "Dukcapil", sourceUrl: null },
    ]);
  });

  it("throws when the values cannot be read, so an empty page is never cached", async () => {
    vi.spyOn(resolver, "resolveDesaTemplate").mockResolvedValue(template);
    mocks.findMany.mockRejectedValue(new Error("db down"));
    await expect(getPublishedTemplateData("d1")).rejects.toThrow("db down");
  });

  it("throws when the template cannot be read, while admin callers still get the fallback", async () => {
    mocks.assignment.mockRejectedValue(new Error("db down"));
    await expect(getPublishedTemplateData("d1")).rejects.toThrow("db down");
    expect((await resolver.resolveDesaTemplate("d1")).templateId).toBe("fallback");
  });
});
