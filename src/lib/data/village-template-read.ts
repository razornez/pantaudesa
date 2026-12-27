/**
 * village-template-read.ts
 *
 * Reads published template data for the public desa detail page.
 * Enforces: ONLY PUBLISHED DataDesa from VISIBLE components is returned.
 * Hidden components and non-published data are NEVER exposed here.
 */

import { db } from "@/lib/db";
import { resolveDesaTemplate } from "@/lib/village-data/template-resolver";
import type { ResolvedTemplate } from "@/lib/village-data/template-resolver";

export type { ResolvedTemplate };

export interface PublishedTemplateSourceSummary {
  componentId: string;
  componentKey: string;
  componentLabel: string;
  sourceLabel: string | null;
  sourceTypeCode: string | null;
  sourceUrl: string | null;
  publishedAt: string | null;
}

/** Where one published value comes from. */
export interface PublishedFieldSource {
  fieldKey: string;
  fieldLabel: string;
  sourceLabel: string;
  sourceUrl: string | null;
}

export interface PublishedTemplateData {
  resolvedTemplate: ResolvedTemplate;
  publishedValues: Record<string, unknown>;
  sourceSummaries: PublishedTemplateSourceSummary[];
  fieldSources: PublishedFieldSource[];
}

/**
 * Get the resolved template and all published DataDesa values for a desa.
 * Safe to call from public pages and never leaks draft/rejected/hidden data.
 *
 * Throws when the database cannot be read: the detail page is cached, so an
 * outage must keep the last good page instead of storing an empty one.
 */
export async function getPublishedTemplateData(
  desaId: string,
): Promise<PublishedTemplateData> {
  const resolvedTemplate = await resolveDesaTemplate(desaId, { throwOnReadError: true });
  const components = new Map(
    resolvedTemplate.visibleComponents
      .filter((component) => !component.componentId.startsWith("fallback-"))
      .map((component) => [component.componentId, component]),
  );

  const publishedValues: Record<string, unknown> = {};
  const summaries = new Map<string, PublishedTemplateSourceSummary>();
  const fieldSources = new Map<string, PublishedFieldSource>();
  if (!db || components.size === 0) {
    return { resolvedTemplate, publishedValues, sourceSummaries: [], fieldSources: [] };
  }

  const rows = await db.dataDesa.findMany({
    where: {
      desaId,
      status: "PUBLISHED",
      isActive: true,
      componentId: { in: [...components.keys()] },
    },
    orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }],
    select: {
      componentId: true,
      fieldKey: true,
      valueJson: true,
      valueText: true,
      sourceLabel: true,
      sourceTypeCode: true,
      sourceUrl: true,
      publishedAt: true,
    },
  });

  // Newest first, so the first row of a field or component wins.
  for (const row of rows) {
    const component = components.get(row.componentId);
    if (!component) continue;

    if (!(row.fieldKey in publishedValues)) {
      publishedValues[row.fieldKey] = row.valueJson ?? row.valueText;
      const sourceLabel = row.sourceLabel?.trim();
      if (sourceLabel) {
        fieldSources.set(row.fieldKey, {
          fieldKey: row.fieldKey,
          fieldLabel:
            component.fields.find((field) => field.fieldKey === row.fieldKey)?.label ?? row.fieldKey,
          sourceLabel,
          sourceUrl: row.sourceUrl,
        });
      }
    }

    if (!summaries.has(row.componentId)) {
      summaries.set(row.componentId, {
        componentId: row.componentId,
        componentKey: component.componentKey,
        componentLabel: component.label,
        sourceLabel: row.sourceLabel,
        sourceTypeCode: row.sourceTypeCode,
        sourceUrl: row.sourceUrl,
        publishedAt: row.publishedAt?.toISOString() ?? null,
      });
    }
  }

  return {
    resolvedTemplate,
    publishedValues,
    sourceSummaries: [...summaries.values()],
    fieldSources: [...fieldSources.values()],
  };
}
