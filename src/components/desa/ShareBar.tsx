"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";

interface ShareBarProps {
  desaNama: string;
  kabupaten: string;
  provinsi: string;
}

/** Opens the share sheet of the device. Browsers without one get a small menu. */
export default function ShareBar({ desaNama, kabupaten, provinsi }: ShareBarProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = `Cek data desa ${desaNama}, ${kabupaten}, ${provinsi} di PantauDesa`;

  const share = async () => {
    if (!navigator.share) {
      setOpen((value) => !value);
      return;
    }
    try {
      await navigator.share({ title: desaNama, text, url: window.location.href });
    } catch {
      // The visitor closed the share sheet.
    }
  };

  const openTarget = (build: (url: string, text: string) => string) => {
    window.open(build(encodeURIComponent(window.location.href), encodeURIComponent(text)), "_blank", "noopener");
    setOpen(false);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard is blocked; the address bar still has the link.
    }
  };

  const item = "flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-sm text-ink-2 hover:bg-brand-50";

  return (
    <div className="relative flex-shrink-0" onKeyDown={(event) => event.key === "Escape" && setOpen(false)}>
      <button type="button" onClick={share} aria-expanded={open} className="btn-lux btn-lux-secondary">
        <Share2 size={16} aria-hidden />
        Bagikan
      </button>
      {open ? (
        <div className="absolute right-0 top-full z-40 mt-2 w-48 rounded-2xl bg-white p-1.5 shadow-lux-2">
          <button type="button" className={item} onClick={() => openTarget((url, body) => `https://wa.me/?text=${body}%20${url}`)}>
            WhatsApp
          </button>
          <button type="button" className={item} onClick={() => openTarget((url) => `https://www.facebook.com/sharer/sharer.php?u=${url}`)}>
            Facebook
          </button>
          <button type="button" className={item} onClick={() => openTarget((url, body) => `https://x.com/intent/post?text=${body}&url=${url}`)}>
            X
          </button>
          <button type="button" className={item} onClick={copy}>
            {copied ? <Check size={15} className="text-good-700" aria-hidden /> : null}
            {copied ? "Tautan tersalin" : "Salin tautan"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
