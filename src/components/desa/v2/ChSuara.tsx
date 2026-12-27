import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Desa } from "@/lib/types";
import DetailSection from "./DetailSection";

export interface VoicePreviewItem {
  id: string;
  category: string;
  text: string;
  author: string;
}

export default function ChSuara({
  id,
  desa,
  voice,
}: {
  id: string;
  desa: Desa;
  voice: { total: number; preview: VoicePreviewItem[] };
}) {
  return (
    <DetailSection
      id={id}
      title="Suara warga"
      intro={
        voice.total > 0
          ? `${voice.total} cerita dari warga ${desa.nama}.`
          : `Belum ada cerita dari warga ${desa.nama}. Ceritamu bisa jadi yang pertama.`
      }
    >
      {voice.preview.length > 0 ? (
        <ul className="mb-4 space-y-2.5">
          {voice.preview.map((item) => (
            <li key={item.id} className="rounded-2xl bg-brand-50 px-4 py-3">
              <p className="line-clamp-4 text-sm leading-relaxed text-ink-2">{item.text}</p>
              <p className="mt-1.5 text-xs text-ink-3">
                {item.author} · <span className="capitalize">{item.category}</span>
              </p>
            </li>
          ))}
        </ul>
      ) : null}
      <Link href={`/desa/${desa.id}/suara`} prefetch={false} className="btn-lux btn-lux-primary w-full sm:w-auto">
        {voice.total > 0 ? "Baca dan tambah cerita" : "Ceritakan kondisi desa"}
        <ArrowRight size={16} aria-hidden />
      </Link>
    </DetailSection>
  );
}
