import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ desa: vi.fn(), template: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: null }));
vi.mock("@/lib/prisma", () => ({ prisma: null }));
vi.mock("@/lib/data/desa-read", () => ({ getDesaByIdOrSlugWithFallback: mocks.desa }));
vi.mock("@/lib/data/village-template-read", () => ({ getPublishedTemplateData: mocks.template }));
vi.mock("@/lib/data/voice-read", () => ({ getVoicePreviewForDesaFromDb: async () => ({ total: 0, preview: [] }) }));

import DesaDetailPage from "@/app/desa/[id]/page";
import { DEFAULT_COMPONENT_CATALOG_MANIFEST } from "@/lib/village-data/component-catalog-manifest";

const desa = {
  id: "contoh", prismaId: "d1", nama: "Contoh", kecamatan: "Kec", kabupaten: "Kab", provinsi: "Prov",
  totalAnggaran: 0, terealisasi: 0, persentaseSerapan: 0, status: "rendah", tahun: 2023, penduduk: 0, kategori: "",
};

async function render(
  publishedValues: Record<string, unknown>,
  { hiddenRenderer, websiteUrl, sourceLabel = "Sumber Uji" }: { hiddenRenderer?: string; websiteUrl?: string; sourceLabel?: string } = {},
) {
  mocks.desa.mockResolvedValue({ ...desa, websiteUrl });
  mocks.template.mockResolvedValue({
    resolvedTemplate: {
      templateId: "t", templateKey: "k", templateName: "n", hiddenComponents: [],
      visibleComponents: DEFAULT_COMPONENT_CATALOG_MANIFEST
        .filter((component) => component.rendererType !== hiddenRenderer)
        .map((component) => ({ ...component, componentId: component.componentKey, fields: [] })),
    },
    publishedValues,
    sourceSummaries: [],
    fieldSources: Object.keys(publishedValues).map((fieldKey) => ({
      fieldKey, fieldLabel: fieldKey, sourceLabel, sourceUrl: "javascript:alert(1)",
    })),
  });
  return renderToStaticMarkup(await DesaDetailPage({ params: Promise.resolve({ id: "contoh" }) }));
}

const text = (html: string) => html.replace(/<script.*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

beforeEach(() => vi.clearAllMocks());

describe("desa detail page", () => {
  it("never shows missing data as zero", async () => {
    const page = text(await render({}));
    expect(page).not.toMatch(/(^|\s)(Rp )?0(%| jiwa| KK| dusun| RT| RW| km²|\s)/);
    expect(page).toContain("Belum tersedia");
    expect(page).toContain("Jumlah penduduk");
  });

  it("does not present Dana Desa as the full budget or invent spending", async () => {
    const page = text(await render({ danaDesa: 1467314000, tahunData: 2023, jumlahPenduduk: 12576, jumlahKK: 3939 }));
    expect(page).toContain("Dana Desa 2023");
    expect(page).toContain("Rp 1,47 miliar");
    expect(page).toContain("belum diterbitkan");
    expect(page).not.toMatch(/Sudah dipakai|Belum terserap|0 dusun/);
  });

  it("shows published spending, including a real zero", async () => {
    const page = text(await render({ totalAnggaran: 2_000_000_000, terealisasi: 0 }));
    expect(page).toContain("Sudah dipakai Rp 0");
    expect(page).toContain("0% anggaran sudah dipakai");
  });

  it("keeps a section hidden when the admin hid its component", async () => {
    expect(await render({})).toContain('id="panduan"');
    const hidden = await render({}, { hiddenRenderer: "citizen_guide" });
    expect(hidden).not.toContain('id="panduan"');
    expect(hidden).not.toContain("#panduan");
  });

  it("uses scraped values only from the village's own website", async () => {
    const values = { kepalaDesa: "Hj. Siti Aminah, S.Pd", jumlahPenduduk: 4321 };
    const sourceLabel = "Website Resmi Desa (OpenSID)";
    const own = text(await render(values, { sourceLabel, websiteUrl: "https://contoh.desa.id/" }));
    expect(own).toContain("Hj. Siti Aminah, S.Pd");
    expect(own).toContain("4.321");

    for (const websiteUrl of [undefined, "https://desalain.desa.id"]) {
      const guessed = text(await render(values, { sourceLabel, websiteUrl }));
      expect(guessed).not.toMatch(/Siti Aminah|4\.321|OpenSID/);
      expect(guessed).toContain("Jumlah penduduk");
    }
  });

  it("does not present menu text or two people as the village head", async () => {
    const options = { sourceLabel: "OPENSID", websiteUrl: "https://contoh.desa.id" };
    for (const wrong of ["Statistik Penduduk Desa Sumput", "Sutarji Sekretaris Desa Misdi", "Kabar Desa Ikuti", "Tidak Ada", "Muhammad Ilhamsekretaris"]) {
      expect(text(await render({ kepalaDesa: wrong }, options))).not.toContain(wrong);
    }
  });

  it("does not link to a source that is not a web address", async () => {
    const html = await render({ danaDesa: 5 });
    expect(html).toContain("Sumber Uji");
    expect(html).not.toContain("javascript:");
  });
});
