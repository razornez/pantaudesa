import { Globe2, Mail, MapPin, Phone } from "lucide-react";
import type { Desa } from "@/lib/types";
import { formatRupiahReadable } from "@/lib/utils";
import DesaMap from "./DesaMap";

const number = (value: number) => value.toLocaleString("id-ID", { maximumFractionDigits: 2 });

export default function ChIdentity({
  desa,
  danaDesa,
  website,
  geo,
}: {
  desa: Desa;
  danaDesa: number | null;
  website: string | null | undefined;
  geo: { lat: number; lng: number } | null;
}) {
  const profil = desa.profil;

  // Only facts we have. A missing number is left out, never shown as 0.
  const facts = [
    desa.penduduk > 0 && { label: "Penduduk", value: number(desa.penduduk), unit: "jiwa" },
    profil && profil.jumlahKk > 0 && { label: "Keluarga", value: number(profil.jumlahKk), unit: "KK" },
    profil && profil.luasWilayah > 0 && { label: "Luas wilayah", value: number(profil.luasWilayah), unit: "km²" },
    danaDesa && { label: `Dana Desa ${desa.tahun}`, value: formatRupiahReadable(danaDesa), unit: "" },
  ].filter((fact) => Boolean(fact)) as { label: string; value: string; unit: string }[];

  const contacts = [
    website && /^https?:\/\//i.test(website) && { href: website, icon: Globe2, label: "Situs desa" },
    profil?.telepon && { href: `tel:${profil.telepon}`, icon: Phone, label: profil.telepon },
    profil?.email && { href: `mailto:${profil.email}`, icon: Mail, label: profil.email },
  ].filter(Boolean) as { href: string; icon: typeof Globe2; label: string }[];

  return (
    <header className={`lux-card grid overflow-hidden ${geo ? "lg:grid-cols-[1.4fr_1fr]" : ""}`}>
      <div className="p-4 sm:p-7">
        <h1 className="display text-[1.75rem] font-semibold leading-tight text-ink-1 sm:text-4xl">{desa.nama}</h1>
        <p className="mt-1.5 flex items-start gap-1.5 text-sm text-ink-3 sm:text-[15px]">
          <MapPin size={16} className="mt-0.5 flex-shrink-0 text-ink-4" aria-hidden />
          {desa.kecamatan}, {desa.kabupaten}, {desa.provinsi}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          {desa.kategori ? (
            <span className="pill-info rounded-full px-3 py-1 font-medium">Desa {titleCase(desa.kategori)}</span>
          ) : null}
          {desa.terakhirDiperbaruiLabel ? <span className="text-ink-3">{desa.terakhirDiperbaruiLabel}</span> : null}
        </div>

        {facts.length > 0 ? (
          <dl className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3">
            {facts.map((fact) => (
              <div key={fact.label} className="flex flex-col-reverse justify-end rounded-2xl bg-brand-50 px-3.5 py-3 sm:px-4">
                <dt className="mt-0.5 text-xs text-ink-3">{fact.label}</dt>
                <dd className="num text-lg font-semibold leading-snug text-ink-1 sm:text-xl">
                  {fact.value}
                  {fact.unit ? <span className="ml-1 text-sm font-normal text-ink-3">{fact.unit}</span> : null}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-5 rounded-2xl bg-brand-50 px-4 py-3 text-sm leading-relaxed text-ink-2">
            Data angka untuk desa ini belum tersedia. Kamu bisa membantu melengkapinya di bagian bawah halaman.
          </p>
        )}

        {contacts.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {contacts.map(({ href, icon: Icon, label }) => (
              <a
                key={href}
                href={href}
                {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="btn-lux btn-lux-ghost max-w-full text-sm"
              >
                <Icon size={15} className="flex-shrink-0" aria-hidden />
                <span className="truncate">{label}</span>
              </a>
            ))}
          </div>
        ) : null}
      </div>

      {geo ? <DesaMap lat={geo.lat} lng={geo.lng} nama={desa.nama} /> : null}
    </header>
  );
}

/** "SANGAT TERTINGGAL" → "Sangat Tertinggal" */
function titleCase(value: string) {
  return value.toLowerCase().replace(/(^|\s)\S/g, (letter) => letter.toUpperCase());
}
