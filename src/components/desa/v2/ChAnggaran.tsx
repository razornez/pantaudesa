import type { Desa } from "@/lib/types";
import { formatRupiahFull, formatRupiahReadable } from "@/lib/utils";
import DetailSection, { FactList, SoftBar } from "./DetailSection";

/**
 * `danaDesa` is the central-government allocation. It is not the APBDes total, and
 * spending is shown only when it was published: no data must not read as "Rp 0 spent".
 */
export default function ChAnggaran({
  id,
  desa,
  danaDesa,
  realisasi,
}: {
  id: string;
  desa: Desa;
  danaDesa: number | null;
  realisasi: number | null;
}) {
  const total = desa.totalAnggaran;
  if (!danaDesa && total <= 0) return null;
  const persen = realisasi !== null && total > 0 ? Math.round((realisasi / total) * 100) : null;

  return (
    <DetailSection id={id} title="Anggaran">
      {danaDesa ? (
        <div>
          <p className="text-sm text-ink-3">Dana Desa {desa.tahun} dari pemerintah pusat</p>
          <p className="num mt-0.5 text-2xl font-semibold text-ink-1">{formatRupiahReadable(danaDesa)}</p>
          <p className="num mt-0.5 text-xs text-ink-3">{formatRupiahFull(danaDesa)}</p>
          {desa.penduduk > 0 ? (
            <p className="mt-2 text-sm leading-relaxed text-ink-2">
              Kira-kira {formatRupiahFull(Math.round(danaDesa / desa.penduduk))} per warga.
            </p>
          ) : null}
        </div>
      ) : null}

      {total > 0 ? (
        <div className={danaDesa ? "mt-4" : undefined}>
          <FactList
            rows={[
              { label: "Total anggaran desa (APBDes)", value: formatRupiahReadable(total) },
              { label: "Sudah dipakai", value: realisasi === null ? null : formatRupiahReadable(realisasi) },
            ]}
          />
          {persen !== null ? (
            <div className="mt-4">
              <p className="mb-1.5 text-sm text-ink-2">{persen}% anggaran sudah dipakai</p>
              <SoftBar percent={persen} tone="good" />
            </div>
          ) : null}
        </div>
      ) : (
        <p className="mt-4 rounded-2xl bg-warn-50 px-4 py-3 text-sm leading-relaxed text-warn-900">
          Total anggaran desa dan pemakaiannya belum diterbitkan, jadi belum bisa dinilai di sini.
        </p>
      )}
    </DetailSection>
  );
}
