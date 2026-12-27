import type { PublishedFieldSource } from "@/lib/data/village-template-read";
import { isPlausiblePersonName } from "@/lib/village-data/person-name";

const letters = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

/** True when the recorded website is the village's own, not the one of a namesake or neighbour. */
export function isOwnWebsite(nama: string, websiteUrl: string | null | undefined): boolean {
  if (!websiteUrl) return false;
  try {
    return letters(new URL(websiteUrl).hostname).includes(letters(nama));
  } catch {
    return false;
  }
}

/**
 * When no website was recorded, the scraper guessed `<name>.desa.id`. Villages often share
 * a name, so one website's population and village head were stored for up to 16 villages.
 * Such values are left out: no number is better than the number of another village.
 */
export function withoutGuessedWebsiteValues(input: {
  nama: string;
  websiteUrl: string | null | undefined;
  publishedValues: Record<string, unknown>;
  fieldSources: PublishedFieldSource[];
}) {
  const ownWebsite = isOwnWebsite(input.nama, input.websiteUrl);
  const publishedValues = { ...input.publishedValues };
  const fieldSources = input.fieldSources.filter((source) => {
    if (!/opensid/i.test(source.sourceLabel)) return true;
    const value = publishedValues[source.fieldKey];
    const usable = ownWebsite && (source.fieldKey !== "kepalaDesa" || isPlausiblePersonName(String(value)));
    if (!usable) delete publishedValues[source.fieldKey];
    return usable;
  });
  return { publishedValues, fieldSources };
}
