import { ArrowUpRight, ChevronDown, FileText } from "lucide-react";
import type { PublishedFieldSource } from "@/lib/data/village-template-read";
import type { Desa } from "@/lib/types";
import DetailSection from "./DetailSection";

const isWebUrl = (url: string | null | undefined): url is string => Boolean(url && /^https?:\/\//i.test(url));

/** Stored labels that are codes rather than names. */
const SOURCE_NAME: Record<string, string> = { OPENMETEO: "Open-Meteo", OPENSID: "Situs resmi desa (OpenSID)" };

export default function ChSumber({
  id,
  desa,
  fieldSources,
}: {
  id: string;
  desa: Desa;
  fieldSources: PublishedFieldSource[];
}) {
  const docs = (desa.dokumen ?? []).filter((doc) => doc.tersedia);
  const sources = new Map<string, { url: string | null; fields: string[] }>();
  for (const { sourceLabel, sourceUrl, fieldLabel } of fieldSources) {
    const name = SOURCE_NAME[sourceLabel] ?? sourceLabel;
    const source = sources.get(name) ?? { url: null, fields: [] };
    source.url ??= sourceUrl;
    if (!source.fields.includes(fieldLabel)) source.fields.push(fieldLabel);
    sources.set(name, source);
  }
  if (sources.size === 0 && docs.length === 0) return null;

  return (
    <DetailSection
      id={id}
      title="Sumber data"
      intro="Semua angka di halaman ini diambil dari sumber berikut. Pakai sebagai rujukan awal, dan cek ke kantor desa untuk kepastian."
    >
      <details className="group -mb-2">
        <summary className="flex min-h-11 list-none items-center justify-between gap-3 text-sm font-medium text-ink-1 [&::-webkit-details-marker]:hidden">
          {[sources.size > 0 && `${sources.size} sumber`, docs.length > 0 && `${docs.length} dokumen`].filter(Boolean).join(" dan ")}
          <ChevronDown size={18} className="flex-shrink-0 text-ink-4 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <ul className="divide-y divide-hair pb-2 pt-1">
          {[...sources].map(([name, source]) => (
            <li key={name} className="flex items-start justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink-1">{name}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-3">{source.fields.join(", ")}</p>
              </div>
              {isWebUrl(source.url) ? <OpenLink href={source.url} label={`Buka sumber ${name}`} /> : null}
            </li>
          ))}
          {docs.map((doc) => (
            <li key={`${doc.nama}-${doc.tahun}`} className="flex items-start justify-between gap-4 py-3">
              <div className="flex min-w-0 gap-2.5">
                <FileText size={16} className="mt-0.5 flex-shrink-0 text-ink-4" aria-hidden />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-1">{doc.nama}</p>
                  <p className="num mt-0.5 text-xs text-ink-3">{doc.jenis} · {doc.tahun}</p>
                </div>
              </div>
              {isWebUrl(doc.url) ? <OpenLink href={doc.url} label={`Buka dokumen ${doc.nama}`} /> : null}
            </li>
          ))}
        </ul>
      </details>
    </DetailSection>
  );
}

function OpenLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="-my-2 inline-flex min-h-11 flex-shrink-0 items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700"
    >
      Buka
      <ArrowUpRight size={14} aria-hidden />
    </a>
  );
}
