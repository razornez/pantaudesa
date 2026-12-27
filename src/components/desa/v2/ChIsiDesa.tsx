import type { ReactNode } from "react";
import type { Desa } from "@/lib/types";
import { formatRupiahReadable } from "@/lib/utils";
import DetailSection, { FactList, SoftBar } from "./DetailSection";

/** Indeks Desa Membangun, each 0–1. Null when not published. */
export interface IdmScores {
  total: number | null;
  sosial: number | null;
  ekonomi: number | null;
  lingkungan: number | null;
}

const score = (value: number) => value.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const count = (value: number | undefined, unit: string) =>
  value && value > 0 ? `${value.toLocaleString("id-ID")} ${unit}` : null;

/** False when the section would be empty, so the page can leave out its link too. */
export function hasProfil(desa: Desa, idm: IdmScores, topografi: string | null) {
  const p = desa.profil;
  return Boolean(
    topografi ||
      Object.values(idm).some((value) => value !== null) ||
      p?.mataPencaharian || p?.potensiUnggulan || p?.jumlahDusun || p?.jumlahRt || p?.jumlahRw ||
      p?.luasSawah || p?.luasHutan || p?.bumdes || p?.aset.length || p?.fasilitas.length || p?.lembaga.length,
  );
}

export default function ChIsiDesa({
  id,
  desa,
  idm,
  topografi,
}: {
  id: string;
  desa: Desa;
  idm: IdmScores;
  topografi: string | null;
}) {
  const profil = desa.profil;
  const facts = [
    { label: "Mata pencaharian utama", value: profil?.mataPencaharian },
    { label: "Bentang alam", value: topografi },
    { label: "Potensi unggulan", value: profil?.potensiUnggulan },
    { label: "Dusun", value: count(profil?.jumlahDusun, "dusun") },
    { label: "RT", value: count(profil?.jumlahRt, "RT") },
    { label: "RW", value: count(profil?.jumlahRw, "RW") },
    { label: "Luas sawah", value: count(profil?.luasSawah, "ha") },
    { label: "Luas hutan/kebun", value: count(profil?.luasHutan, "ha") },
    {
      label: "BUMDes",
      value: profil?.bumdes ? `${profil.bumdes.nama} · ${profil.bumdes.bidangUsaha}` : null,
    },
  ];
  const idmRows = [
    { label: "Sosial", hint: "kesehatan, pendidikan, permukiman", value: idm.sosial },
    { label: "Ekonomi", hint: "usaha, pasar, akses", value: idm.ekonomi },
    { label: "Lingkungan", hint: "kualitas alam, risiko bencana", value: idm.lingkungan },
  ].filter((row): row is typeof row & { value: number } => row.value !== null);

  const aset = profil?.aset ?? [];
  const fasilitas = profil?.fasilitas ?? [];
  const lembaga = profil?.lembaga ?? [];

  const hasFacts = facts.some((fact) => fact.value);
  const hasIdm = idm.total !== null || idmRows.length > 0;

  return (
    <DetailSection id={id} title="Profil desa">
      <div className="space-y-6">
        {hasFacts ? <FactList rows={facts} /> : null}

        {hasIdm ? (
          <div className="rounded-2xl bg-brand-50 p-4 sm:p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-sm font-medium text-ink-1">Indeks Desa Membangun</h3>
              {idm.total !== null ? (
                <p className="num text-xl font-semibold text-ink-1">
                  {score(idm.total)} <span className="text-xs font-normal text-ink-3">dari 1</span>
                </p>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-3">
              Ukuran kemajuan desa dari Kementerian Desa. Makin dekat ke 1, makin maju.
            </p>
            {idmRows.length > 0 ? (
              <ul className="mt-4 grid gap-4 sm:grid-cols-3">
                {idmRows.map((row) => (
                  <li key={row.label}>
                    <div className="mb-1.5 flex items-baseline justify-between text-sm">
                      <span className="text-ink-2">{row.label}</span>
                      <span className="num font-medium text-ink-1">{score(row.value)}</span>
                    </div>
                    <SoftBar percent={row.value * 100} />
                    <p className="mt-1 text-xs text-ink-3">{row.hint}</p>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <MoreList
          title="Fasilitas umum"
          items={fasilitas.map((item) => ({ name: item.nama, detail: `${item.jumlah}` }))}
        />
        <MoreList
          title="Lembaga desa"
          items={lembaga.map((item) => ({
            name: item.nama,
            detail: `${item.aktif ? "Aktif" : "Tidak aktif"} · ${item.anggota} anggota`,
          }))}
        />
        <MoreList
          title="Aset desa"
          items={aset.map((item) => ({
            name: item.nama,
            detail: `${formatRupiahReadable(item.nilai)} · kondisi ${item.kondisi}`,
          }))}
        />
      </div>
    </DetailSection>
  );
}

function MoreList({ title, items }: { title: string; items: { name: string; detail: ReactNode }[] }) {
  if (items.length === 0) return null;
  return (
    <details className="group">
      <summary className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium text-ink-1">
        {title}
        <span className="text-xs font-normal text-brand-600">
          {items.length} data · <span className="group-open:hidden">lihat</span>
          <span className="hidden group-open:inline">tutup</span>
        </span>
      </summary>
      <FactList rows={items.map((item) => ({ label: item.name, value: item.detail }))} />
    </details>
  );
}
