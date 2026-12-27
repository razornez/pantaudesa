"use client";

import { useState } from "react";
import Link from "next/link";
import { Upload, ShieldCheck, CheckCircle2, Loader2, X } from "lucide-react";
import { DOCUMENT_CATEGORIES } from "@/lib/storage/upload-validation";

interface Props {
  desaId: string;
  desaNama: string;
  /** Human labels of the data dimensions still missing for this desa. */
  missing: string[];
  /** accept attribute for the file input (mime + extensions). */
  accept: string;
  /** Allowed format labels (e.g. PDF, XLSX) for the hint line. */
  formatLabels: string[];
  maxFileMb: number;
}

type Status = "idle" | "submitting" | "done" | "error";

export default function PublicContributeForm({
  desaId,
  desaNama,
  missing,
  accept,
  formatLabels,
  maxFileMb,
}: Props) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState<string>(DOCUMENT_CATEGORIES[0].value);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [ack, setAck] = useState(false);

  const canSubmit = files.length > 0 && title.trim().length > 0 && ack && status !== "submitting";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setStatus("submitting");
    setMessage("");
    try {
      const fd = new FormData();
      fd.set("desaId", desaId);
      fd.set("category", category);
      fd.set("title", title.trim());
      fd.set("note", note.trim());
      fd.set("contributorName", name.trim());
      fd.set("contributorContact", contact.trim());
      fd.set("responsibilityAck", ack ? "true" : "false");
      files.forEach((f) => fd.append("files", f));

      const res = await fetch("/api/public/contribute", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus("error");
        setMessage(data?.error ?? "Gagal mengirim. Coba lagi.");
        return;
      }
      setStatus("done");
      setMessage(data?.message ?? "Terima kasih! Dokumen masuk antrian peninjauan.");
      setFiles([]); setTitle(""); setNote(""); setName(""); setContact(""); setAck(false);
    } catch {
      setStatus("error");
      setMessage("Gagal terhubung ke server. Coba lagi.");
    }
  }

  return (
    <section id="lengkapi" className="lux-card scroll-mt-36 p-4 sm:p-6">
      <h2 className="text-lg font-semibold tracking-tight text-ink-1">
        {missing.length > 0 ? "Belum tersedia" : "Punya data yang lebih baru?"}
      </h2>
      {missing.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {missing.map((label) => (
            <li key={label} className="rounded-full bg-black/[.04] px-3 py-1 text-xs text-ink-2">{label}</li>
          ))}
        </ul>
      ) : null}
      <p className="mt-3 text-sm leading-relaxed text-ink-3">
        Punya dokumen resmi {desaNama}? Kirim ke kami. Tim PantauDesa akan memeriksanya sebelum ditampilkan.
      </p>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="btn-lux btn-lux-ghost mt-4 w-full sm:w-auto"
        aria-expanded={open}
      >
        <Upload size={16} aria-hidden />
        {open ? "Tutup formulir" : "Bantu lengkapi data"}
      </button>

      {open && (
        <div className="mt-5 border-t border-hair pt-5">
          {/* Admin-desa official-channel notice */}
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3">
            <ShieldCheck size={16} className="mt-0.5 flex-shrink-0 text-amber-600" />
            <div className="text-xs leading-relaxed text-amber-900">
              <p className="font-bold">Apakah Anda admin desa?</p>
              <p className="mt-0.5">
                Jika Anda perangkat/admin {desaNama}, sebaiknya isi data lewat jalur resmi agar bisa
                terbit lebih cepat dan terverifikasi.{" "}
                <Link href="/login" className="font-semibold text-amber-800 underline hover:text-amber-950">
                  Masuk
                </Link>{" "}
                atau{" "}
                <Link href="/daftar" className="font-semibold text-amber-800 underline hover:text-amber-950">
                  daftar
                </Link>
                , lalu ajukan{" "}
                <Link href="/profil/klaim-admin-desa" className="font-semibold text-amber-800 underline hover:text-amber-950">
                  klaim Admin Desa
                </Link>
                .
              </p>
            </div>
          </div>

          {status === "done" ? (
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4">
              <CheckCircle2 size={20} className="mt-0.5 flex-shrink-0 text-emerald-600" />
              <div>
                <p className="text-sm font-bold text-emerald-800">Terkirim — menunggu peninjauan</p>
                <p className="mt-1 text-xs leading-relaxed text-emerald-700">{message}</p>
                <button
                  type="button"
                  onClick={() => setStatus("idle")}
                  className="mt-3 text-xs font-semibold text-emerald-700 underline hover:text-emerald-900"
                >
                  Kirim dokumen lain
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Category */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Jenis data / dokumen</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="select-lux"
                >
                  {DOCUMENT_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>

              {/* Title */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Keterangan dokumen <span className="text-rose-500">*</span></label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={200}
                  placeholder={`Mis. APBDes ${desaNama} 2024`}
                  className="field-lux"
                />
              </div>

              {/* File input */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">File dokumen <span className="text-rose-500">*</span></label>
                <input
                  type="file"
                  accept={accept}
                  multiple
                  onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Format: {formatLabels.join(", ")} · maks {maxFileMb} MB/file
                </p>
                {files.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {files.map((f, i) => (
                      <li key={i} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                        <span className="truncate">{f.name}</span>
                        <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="flex-shrink-0 text-slate-400 hover:text-rose-500" aria-label="Hapus file">
                          <X size={13} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Optional note */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Catatan (opsional)</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  rows={2}
                  placeholder="Sumber dokumen, tahun, atau konteks lain"
                  className="textarea-lux"
                />
              </div>

              {/* Optional contributor identity */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={120}
                  placeholder="Nama kamu (opsional)"
                  className="field-lux"
                />
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  maxLength={160}
                  placeholder="Email/HP untuk follow-up (opsional)"
                  className="field-lux"
                />
              </div>

              {/* Responsibility ack */}
              <label className="flex items-start gap-2.5 rounded-xl bg-slate-50 px-3.5 py-3">
                <input
                  type="checkbox"
                  checked={ack}
                  onChange={(e) => setAck(e.target.checked)}
                  className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-400"
                />
                <span className="text-xs leading-relaxed text-slate-600">
                  Saya menyatakan dokumen ini asli/benar dan boleh ditinjau tim PantauDesa. Saya paham
                  data tidak langsung tampil sebelum diverifikasi.
                </span>
              </label>

              {status === "error" && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{message}</p>
              )}

              <button
                type="submit"
                disabled={!canSubmit}
                className="btn-lux btn-lux-primary w-full"
              >
                {status === "submitting" ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Mengirim…
                  </>
                ) : (
                  <>
                    <Upload size={16} /> Kirim untuk ditinjau
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
