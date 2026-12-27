import type { Desa } from "@/lib/types";
import DetailSection, { FactList, SoftBar } from "./DetailSection";

/** Shown only when a score was published. There is no estimate. */
export function ChTransparansi({ id, desa }: { id: string; desa: Desa }) {
  const skor = desa.skorTransparansi;
  if (!skor) return null;
  const parts = [
    { label: "Laporan tepat waktu", value: skor.ketepatan },
    { label: "Dokumen bisa diakses warga", value: skor.kelengkapan },
    { label: "Anggaran dipakai konsisten", value: skor.konsistensi },
    { label: "Cepat menjawab warga", value: skor.responsif },
  ].filter((part) => part.value > 0); // 0 = not published

  return (
    <DetailSection id={id} title="Keterbukaan informasi">
      <p className="num text-2xl font-semibold text-ink-1">
        {skor.total} <span className="text-sm font-normal text-ink-3">dari 100</span>
      </p>
      {parts.length > 0 ? (
        <ul className="mt-4 grid gap-x-10 gap-y-4 sm:grid-cols-2">
          {parts.map((part) => (
            <li key={part.label}>
              <div className="mb-1.5 flex items-baseline justify-between text-sm">
                <span className="text-ink-2">{part.label}</span>
                <span className="num font-medium text-ink-1">{part.value}</span>
              </div>
              <SoftBar percent={part.value} />
            </li>
          ))}
        </ul>
      ) : null}
    </DetailSection>
  );
}

export function ChPerangkat({ id, desa }: { id: string; desa: Desa }) {
  const perangkat = desa.perangkat ?? [];
  if (perangkat.length === 0) return null;
  return (
    <DetailSection id={id} title="Perangkat desa" intro="Orang yang bisa kamu tanya di kantor desa.">
      <FactList rows={perangkat.map((person) => ({ label: person.jabatan, value: person.nama }))} />
    </DetailSection>
  );
}
