import { SITE_URL } from "@/lib/site-url";
import type { MetadataRoute } from "next";
import { assertCacheableRead, getDesaListResult } from "@/lib/data/desa-read";

const BASE_URL = SITE_URL;

// Regenerate at most once per hour. If the DB is unavailable the last good sitemap
// stays; a build without a DB ships the static routes only.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/`, changeFrequency: "daily", priority: 1 },
    { url: `${BASE_URL}/desa`, changeFrequency: "daily", priority: 0.9 },
    { url: `${BASE_URL}/bandingkan`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${BASE_URL}/suara-warga`, changeFrequency: "daily", priority: 0.7 },
    { url: `${BASE_URL}/panduan`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${BASE_URL}/panduan/kewenangan`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${BASE_URL}/tentang/kenapa-desa-dipantau`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${BASE_URL}/badge`, changeFrequency: "monthly", priority: 0.3 },
  ];

  const result = await getDesaListResult();
  assertCacheableRead(result.state);
  const desaRoutes: MetadataRoute.Sitemap = result.items.map((desa) => ({
    url: `${BASE_URL}/desa/${desa.id}`,
    lastModified: desa.dataPublishedAt ? new Date(desa.dataPublishedAt) : undefined,
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  return [...staticRoutes, ...desaRoutes];
}
