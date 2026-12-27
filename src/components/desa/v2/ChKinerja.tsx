import type { Desa } from "@/lib/types";
import { formatRupiahReadable } from "@/lib/utils";
import DetailSection, { SoftBar } from "./DetailSection";

export function hasKinerja(desa: Desa) {
  return Boolean(desa.apbdes?.length || desa.outputFisik?.length || desa.riwayat?.length);
}

export default function ChKinerja({ id, desa }: { id: string; desa: Desa }) {
  if (!hasKinerja(desa)) return null;
  const riwayat = [...(desa.riwayat ?? [])].sort((a, b) => a.tahun - b.tahun);

  const groups = [
    {
      title: "Per bidang",
      rows: [...(desa.apbdes ?? [])]
        .sort((a, b) => b.anggaran - a.anggaran)
        .map((item) => ({
          key: `bidang-${item.kode}`,
          label: item.bidang,
          percent: item.persentase,
          note: `${formatRupiahReadable(item.realisasi)} dari ${formatRupiahReadable(item.anggaran)}`,
        })),
    },
    {
      title: "Hasil fisik",
      rows: (desa.outputFisik ?? []).map((item) => ({
        key: `fisik-${item.label}`,
        label: item.label,
        percent: item.persentase,
        note: `${item.realisasi} dari ${item.target} ${item.satuan}`,
      })),
    },
    {
      title: "Anggaran terpakai per tahun",
      rows: riwayat.map((item) => ({
        key: `tahun-${item.tahun}`,
        label: String(item.tahun),
        percent: item.persentaseSerapan,
        note: `${formatRupiahReadable(item.terealisasi)} dari ${formatRupiahReadable(item.totalAnggaran)}`,
      })),
    },
  ].filter((group) => group.rows.length > 0);

  return (
    <DetailSection id={id} title="Pemakaian anggaran">
      <div className="space-y-6">
        {groups.map((group) => (
          <div key={group.title}>
            <h3 className="mb-3 text-sm font-medium text-ink-2">{group.title}</h3>
            <ul className="grid gap-x-10 gap-y-4 sm:grid-cols-2">
              {group.rows.map((row) => (
                <li key={row.key}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-ink-1">{row.label}</span>
                    <span className="num font-medium text-ink-1">{row.percent}%</span>
                  </div>
                  <SoftBar percent={row.percent} />
                  <p className="num mt-1 text-xs text-ink-3">{row.note}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </DetailSection>
  );
}
