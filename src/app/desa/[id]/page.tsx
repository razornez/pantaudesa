import { SITE_URL } from "@/lib/site-url";
import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDesaByIdOrSlugWithFallback } from "@/lib/data/desa-read";
import {
  buildPublishedProfilSection,
  readPublishedNumber,
  readPublishedString,
  toPublishedApbdesItems,
  toPublishedOutputFisikArray,
  toPublishedPerangkatDesaArray,
  toPublishedRiwayatArray,
} from "@/lib/data/desa-template-public-view";
import { isOwnWebsite, withoutGuessedWebsiteValues } from "@/lib/village-data/website-values";
import { mergePublishedSkorTransparansi } from "@/lib/data/desa-public-view";
import { getPublishedTemplateData } from "@/lib/data/village-template-read";
import PublicContributeForm from "@/components/desa/PublicContributeForm";
import {
  getAcceptedFileInputValue,
  getAllowedFormatLabels,
  getMaxFileSizeBytes,
} from "@/lib/storage/upload-validation";
import { getVoicePreviewForDesaFromDb } from "@/lib/data/voice-read";
import { perfStart, publicPerfLog } from "@/lib/perf";
import {
  buildPublicDetailRenderPlan,
  getOrderedVisibleSlots,
  type PublicDetailSlotKey,
} from "@/lib/village-data/public-detail-composition";
import { buildRuntimeTemplateManifest } from "@/lib/village-data/runtime-template-manifest";
import type { ComponentRendererType } from "@/lib/village-data/component-catalog-manifest";
import { PUBLIC_TEMPLATE_RENDERER_REGISTRY } from "@/components/desa/public-template-registry";
import ShareBar from "@/components/desa/ShareBar";
import ChIdentity from "@/components/desa/v2/ChIdentity";
import ChSumber from "@/components/desa/v2/ChSumber";
import ChAnggaran from "@/components/desa/v2/ChAnggaran";
import ChKinerja, { hasKinerja } from "@/components/desa/v2/ChKinerja";
import ChIsiDesa, { hasProfil } from "@/components/desa/v2/ChIsiDesa";
import { ChPerangkat, ChTransparansi } from "@/components/desa/v2/ChTransparansi";
import ChPanduan from "@/components/desa/v2/ChPanduan";
import ChSuara, { type VoicePreviewItem } from "@/components/desa/v2/ChSuara";

import type { Metadata } from "next";

// Rendered on the first visit, then served from the cache and refreshed every
// 5 minutes. Without generateStaticParams, Next.js renders this route on every
// request and ignores revalidate.
export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

interface Props {
  params: Promise<{ id: string }>;
}

const BASE_URL = SITE_URL;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const desa = await getDesaByIdOrSlugWithFallback(id);
  if (!desa) return { title: "Desa Tidak Ditemukan" };

  const title = `${desa.nama}, ${desa.kabupaten} - Data Desa Transparan`;
  const description = `Data resmi ${desa.nama}, ${desa.kecamatan}, ${desa.kabupaten}, ${desa.provinsi}. Lihat dana desa, anggaran APBDes, jumlah penduduk, dan sumber datanya.`;
  const pageUrl = `${BASE_URL}/desa/${desa.id}`;
  const ogImage = `${BASE_URL}/desa/${desa.id}/opengraph-image`;
  const keywords = [
    desa.nama,
    `desa ${desa.nama}`,
    desa.kecamatan,
    desa.kabupaten,
    desa.provinsi,
    "dana desa",
    "APBDes",
    "transparansi desa",
    "anggaran desa",
    `dana desa ${desa.kabupaten}`,
  ].filter(Boolean);

  return {
    title,
    description,
    keywords,
    alternates: { canonical: pageUrl },
    openGraph: {
      title,
      description,
      url: pageUrl,
      type: "article",
      siteName: "PantauDesa",
      locale: "id_ID",
      images: [{ url: ogImage, width: 1200, height: 630, alt: `${desa.nama} - PantauDesa` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function DesaDetailPage({ params }: Props) {
  const routeTimer = perfStart();
  const { id } = await params;
  const desaTimer = perfStart();
  const desa = await getDesaByIdOrSlugWithFallback(id);
  publicPerfLog("public.desa-detail", "getDesaByIdOrSlugWithFallback()", desaTimer);
  if (!desa) return notFound();

  const desaDbId = desa.prismaId ?? desa.id;
  const [templateData, voicePreview] = await Promise.all([
    getPublishedTemplateData(desaDbId),
    getVoicePreviewForDesaFromDb(desaDbId),
  ]);
  const runtimeManifest = buildRuntimeTemplateManifest(templateData.resolvedTemplate);
  publicPerfLog("public.desa-detail", "routeDataReady", routeTimer);

  const { publishedValues, fieldSources } = withoutGuessedWebsiteValues({
    nama: desa.nama,
    websiteUrl: desa.websiteUrl,
    publishedValues: templateData.publishedValues,
    fieldSources: templateData.fieldSources,
  });
  const publishedPenduduk = readPublishedNumber(publishedValues, "jumlahPenduduk");
  const publishedTahun = readPublishedNumber(publishedValues, "tahunData");
  const publishedTotalAnggaran = readPublishedNumber(publishedValues, "totalAnggaran");
  const publishedTerealisasi = readPublishedNumber(publishedValues, "terealisasi");
  const publishedPersentaseSerapan = readPublishedNumber(publishedValues, "persentaseSerapan");
  // Dana Desa pagu from DJPK (always present after ingestion; not the same as
  // APBDes totalAnggaran but the closest real budget figure we have).
  const publishedDanaDesa = readPublishedNumber(publishedValues, "danaDesa");

  const desaView = {
    ...desa,
    kecamatan: readPublishedString(publishedValues, "kecamatan") ?? desa.kecamatan,
    kabupaten: readPublishedString(publishedValues, "kabupaten") ?? desa.kabupaten,
    provinsi: readPublishedString(publishedValues, "provinsi") ?? desa.provinsi,
    kategori: readPublishedString(publishedValues, "kategori") ?? desa.kategori,
    perangkat: toPublishedPerangkatDesaArray(
      publishedValues.perangkatDesa,
      readPublishedString(publishedValues, "kepalaDesa"),
    ),
    profil: buildPublishedProfilSection(publishedValues, desa.profil) ?? undefined,
    apbdes: toPublishedApbdesItems(publishedValues.apbdesItems),
    outputFisik: toPublishedOutputFisikArray(publishedValues.outputFisik),
    riwayat: toPublishedRiwayatArray(publishedValues.riwayatAPBDes),
    penduduk: publishedPenduduk ?? desa.penduduk,
    tahun: publishedTahun ?? desa.tahun,
    // Dana Desa is only the central-government share, so it never stands in for the
    // APBDes total. The other income sources are unknown, not zero, and are not shown.
    totalAnggaran: publishedTotalAnggaran ?? desa.totalAnggaran,
    terealisasi: publishedTerealisasi ?? desa.terealisasi,
    pendapatan: publishedDanaDesa
      ? { danaDesa: publishedDanaDesa, add: 0, pades: 0, bantuanKeuangan: 0 }
      : undefined,
  };
  const realisasi = publishedTerealisasi ?? (desa.terealisasi > 0 ? desa.terealisasi : null);

  desaView.persentaseSerapan =
    publishedPersentaseSerapan ??
    (desaView.totalAnggaran > 0
      ? Math.round((desaView.terealisasi / desaView.totalAnggaran) * 100)
      : desa.persentaseSerapan);

  // Only a published score is shown; there is no estimate when none exists.
  desaView.skorTransparansi = readPublishedNumber(publishedValues, "skorTransparansiTotal") !== null
    ? mergePublishedSkorTransparansi(undefined, publishedValues)
    : undefined;

  const visibleComponents = runtimeManifest.visibleComponents;

  // Real coordinates from DataDesa (for the map)
  const realLat = readPublishedNumber(publishedValues, "geoLat");
  const realLng = readPublishedNumber(publishedValues, "geoLng");
  const geoIsReal = realLat !== null && realLng !== null;

  const visibleSlots = getOrderedVisibleSlots(visibleComponents);
  const renderPlan = buildPublicDetailRenderPlan(visibleComponents);
  const hasRenderer = (rendererType: string) =>
    visibleComponents.some((component) => component.rendererType === rendererType);

  const showBudgetSummary = hasRenderer("budget_summary") || hasRenderer("pendapatan_breakdown");
  const showSourceSection = hasRenderer("source_snapshot");
  const showPerangkatSection = hasRenderer("perangkat_contacts");
  const showTransparansiSection = hasRenderer("transparency_metrics");
  const showKinerjaSection = hasRenderer("kinerja_breakdown");
  const showProfilSection = hasRenderer("kelengkapan_tabs");
  const showPanduanSection = hasRenderer("citizen_guide");
  const showSuaraSection = hasRenderer("voice_preview");
  const showFirstView = visibleSlots.includes("first_view");

  const voiceSummary = showSuaraSection
    ? voicePreview
    : { total: 0, preview: [] as VoicePreviewItem[] };

  // Registry-only components (non-legacy renderers, e.g. agenda_desa)
  const registryOnlySectionEntries = await Promise.all(
    renderPlan
      .filter((item) => item.kind === "registry_component")
      .map(async (item) => {
        const section = await PUBLIC_TEMPLATE_RENDERER_REGISTRY[
          item.rendererType as ComponentRendererType
        ]?.render({
          desa: desaView,
          publishedValues,
          sourceSummaries: templateData.sourceSummaries,
        });
        return [item.componentKey, section] as const;
      }),
  );
  const registryNodesByKey = new Map(
    registryOnlySectionEntries.filter(
      (entry) => entry[1] !== null && entry[1] !== undefined && entry[1] !== false,
    ) as Array<readonly [string, ReactNode]>,
  );

  // Sections follow the order and visibility the admin set in the template. A section
  // without data is left out here and named once in the "help complete" card instead.
  const sections: { id: string; label: string; node: ReactNode }[] = [];
  const addSection = (id: string, label: string, node: ReactNode) => sections.push({ id, label, node });
  const perangkat = desaView.perangkat ?? [];
  const idm = {
    total: readPublishedNumber(publishedValues, "idmScore"),
    sosial: readPublishedNumber(publishedValues, "idmIks"),
    ekonomi: readPublishedNumber(publishedValues, "idmIke"),
    lingkungan: readPublishedNumber(publishedValues, "idmIkl"),
  };

  const topografi = readPublishedString(publishedValues, "topografi");

  const addSlot = (slot: PublicDetailSlotKey) => {
    switch (slot) {
      case "transparansi":
        if (showTransparansiSection && desaView.skorTransparansi) {
          addSection("keterbukaan", "Keterbukaan", <ChTransparansi id="keterbukaan" desa={desaView} />);
        }
        if (showPerangkatSection && perangkat.length > 0) {
          addSection("perangkat", "Perangkat", <ChPerangkat id="perangkat" desa={desaView} />);
        }
        break;
      case "sumber_dokumen":
        if (showSourceSection && (fieldSources.length > 0 || desaView.dokumen?.some((doc) => doc.tersedia))) {
          addSection("sumber", "Sumber", <ChSumber id="sumber" desa={desaView} fieldSources={fieldSources} />);
        }
        break;
      case "ringkasan_anggaran":
        if (showBudgetSummary && (publishedDanaDesa || desaView.totalAnggaran > 0)) {
          addSection(
            "anggaran",
            "Anggaran",
            <ChAnggaran id="anggaran" desa={desaView} danaDesa={publishedDanaDesa} realisasi={realisasi} />,
          );
        }
        break;
      case "kinerja_anggaran":
        if (showKinerjaSection && hasKinerja(desaView)) {
          addSection("pemakaian", "Pemakaian", <ChKinerja id="pemakaian" desa={desaView} />);
        }
        break;
      case "kelengkapan_desa":
        if (showProfilSection && hasProfil(desaView, idm, topografi)) {
          addSection(
            "profil",
            "Profil",
            <ChIsiDesa
              id="profil"
              desa={desaView}
              idm={idm}
              topografi={topografi}
            />,
          );
        }
        break;
      case "panduan_warga":
        if (showPanduanSection) addSection("panduan", "Panduan", <ChPanduan id="panduan" desa={desaView} />);
        break;
      case "suara_warga":
        if (showSuaraSection) {
          addSection("suara", "Suara warga", <ChSuara id="suara" desa={desaView} voice={voiceSummary} />);
        }
        break;
    }
  };

  for (const item of renderPlan) {
    if (item.kind === "legacy_slot") {
      addSlot(item.slot);
      continue;
    }
    const section = registryNodesByKey.get(item.componentKey);
    if (!section) continue;
    const component = visibleComponents.find((entry) => entry.componentKey === item.componentKey);
    addSection(
      item.componentKey,
      component?.navLabel ?? item.componentKey,
      <div id={item.componentKey} className="lux-card scroll-mt-36 p-4 sm:p-6">{section}</div>,
    );
  }

  const missing = [
    !geoIsReal && "Lokasi di peta",
    !(desaView.penduduk > 0) && "Jumlah penduduk",
    readPublishedNumber(publishedValues, "luasWilayah") === null && "Luas wilayah",
    perangkat.length === 0 && "Kepala desa dan perangkat",
    !publishedDanaDesa && "Dana Desa",
    !(desaView.totalAnggaran > 0) && "Total anggaran (APBDes)",
    realisasi === null && "Pemakaian anggaran",
    !desaView.dokumen?.some((doc) => doc.tersedia) && "Dokumen publik",
  ].filter((label): label is string => Boolean(label));

  const pageUrl = `${BASE_URL}/desa/${desaView.id}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "GovernmentOrganization",
    name: desaView.nama,
    description: `Data transparansi desa ${desaView.nama}, ${desaView.kecamatan}, ${desaView.kabupaten}, ${desaView.provinsi}.`,
    url: pageUrl,
    address: {
      "@type": "PostalAddress",
      addressLocality: desaView.kecamatan,
      addressRegion: desaView.provinsi,
      addressCountry: "ID",
    },
    ...(realLat !== null && realLng !== null ? { geo: { "@type": "GeoCoordinates", latitude: realLat, longitude: realLng } } : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-5 sm:space-y-5 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="min-w-0">
            <ol className="flex items-center gap-1.5 text-sm text-ink-3">
              <li className="hidden sm:block">
                <Link href="/" prefetch={false} className="hover:text-brand-600">Beranda</Link>
              </li>
              <li aria-hidden className="hidden sm:block">›</li>
              <li>
                <Link href="/desa" prefetch={false} className="inline-flex min-h-11 items-center hover:text-brand-600">
                  <span aria-hidden className="mr-1 sm:hidden">‹</span>
                  <span className="sm:hidden">Semua desa</span>
                  <span className="hidden sm:inline">Desa</span>
                </Link>
              </li>
              <li aria-hidden className="hidden sm:block">›</li>
              <li aria-current="page" className="hidden truncate text-ink-1 sm:block">{desaView.nama}</li>
            </ol>
          </nav>
          <ShareBar desaNama={desaView.nama} kabupaten={desaView.kabupaten} provinsi={desaView.provinsi} />
        </div>

        {showFirstView ? (
          <ChIdentity
            desa={desaView}
            danaDesa={publishedDanaDesa}
            website={isOwnWebsite(desa.nama, desa.websiteUrl) ? desa.websiteUrl : desaView.profil?.website}
            geo={realLat !== null && realLng !== null ? { lat: realLat, lng: realLng } : null}
          />
        ) : null}

        {sections.length > 1 ? (
          <nav
            aria-label="Bagian halaman"
            className="glass no-scrollbar sticky top-[4.5rem] z-30 flex gap-1 overflow-x-auto rounded-full p-1"
          >
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="flex min-h-10 flex-shrink-0 items-center rounded-full px-3.5 text-sm font-medium text-ink-2 transition-colors hover:bg-brand-50 hover:text-brand-700"
              >
                {section.label}
              </a>
            ))}
          </nav>
        ) : null}

        {sections.map((section) => (
          <Fragment key={section.id}>{section.node}</Fragment>
        ))}

        <PublicContributeForm
          desaId={desaDbId}
          desaNama={desaView.nama}
          missing={missing}
          accept={getAcceptedFileInputValue()}
          formatLabels={getAllowedFormatLabels()}
          maxFileMb={Math.round(getMaxFileSizeBytes() / (1024 * 1024))}
        />
      </div>
    </>
  );
}
