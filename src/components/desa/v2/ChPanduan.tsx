import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { Desa } from "@/lib/types";
import { getExpectations, type ExpectedStatus } from "@/lib/expectations";
import DetailSection from "./DetailSection";

const STEPS = [
  { title: "Pahami hak warga", body: "Mulai dari hal yang bisa ditanyakan, bukan langsung menyimpulkan." },
  { title: "Tanya pihak yang tepat", body: "Bedakan urusan desa, kabupaten, dan layanan lain." },
  { title: "Cek sebelum melapor", body: "Pastikan dokumen, konteks, dan jalur tanya sudah dicoba." },
  { title: "Sampaikan suara warga", body: "Bagikan kondisi desa, atau lanjut ke kanal resmi bila sudah siap." },
];

const GROUPS: { status: ExpectedStatus; label: string }[] = [
  { status: "wajib", label: "Ada dasar aturannya" },
  { status: "direncanakan", label: "Sudah direncanakan di APBDes" },
  { status: "tanyakan", label: "Bisa ditanyakan ke desa" },
];

export default function ChPanduan({ id, desa }: { id: string; desa: Desa }) {
  const { items } = getExpectations(desa);
  const levels = [
    { who: `Kepala Desa ${desa.nama}`, when: "Pertama. Untuk pelayanan, jalan, atau urusan di tingkat desa." },
    { who: `BPD ${desa.nama} dan Camat ${desa.kecamatan}`, when: "Jika tidak dijawab. Keduanya ikut mengawasi pemerintah desa." },
    { who: `Inspektorat ${desa.kabupaten} atau Ombudsman ${desa.provinsi}`, when: "Terakhir. Untuk dugaan pelanggaran yang tidak ditangani." },
  ];

  return (
    <DetailSection id={id} title="Panduan warga" intro="Daftar ini untuk membantumu bertanya, bukan bukti pelanggaran.">
      <div className="divide-y divide-hair">
        <Fold title="Apa saja yang bisa saya tanyakan?">
          <div className="space-y-5">
            {GROUPS.map((group) => {
              const rows = items.filter((item) => item.status === group.status);
              if (rows.length === 0) return null;
              return (
                <div key={group.status}>
                  <h3 className="mb-2 text-xs font-medium text-ink-3">{group.label}</h3>
                  <ul className="space-y-3">
                    {rows.map((item) => (
                      <li key={item.label}>
                        <p className="text-sm font-medium text-ink-1">
                          {item.label}
                          {item.nilai ? <span className="num font-normal text-ink-3"> · {item.nilai}</span> : null}
                        </p>
                        <p className="mt-0.5 text-sm leading-relaxed text-ink-3">{item.detail}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </Fold>
        <Fold title="Apa yang dilakukan sebelum melapor?">
          <Numbered rows={STEPS} />
        </Fold>
        <Fold title="Kalau perlu melapor, ke mana dulu?">
          <Numbered rows={levels.map((level) => ({ title: level.who, body: level.when }))} />
        </Fold>
      </div>
    </DetailSection>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-12 list-none items-center justify-between gap-3 text-[15px] font-medium text-ink-1 [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown size={18} className="flex-shrink-0 text-ink-4 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="pb-4 pt-1">{children}</div>
    </details>
  );
}

function Numbered({ rows }: { rows: { title: string; body: string }[] }) {
  return (
    <ol className="space-y-3">
      {rows.map((row, index) => (
        <li key={row.title} className="flex gap-3">
          <span className="num flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-medium text-brand-700" aria-hidden>
            {index + 1}
          </span>
          <div>
            <p className="text-sm font-medium text-ink-1">{row.title}</p>
            <p className="mt-0.5 text-sm leading-relaxed text-ink-3">{row.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
