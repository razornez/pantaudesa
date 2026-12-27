"use client";

import dynamic from "next/dynamic";
import { ArrowUpRight } from "lucide-react";

// Leaflet touches `window`, so load the actual map client-only (no SSR).
const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full" />,
});

export default function DesaMap({ lat, lng, nama }: { lat: number; lng: number; nama: string }) {
  return (
    // isolate: Leaflet uses z-index up to 1000 and would cover the sticky navigation.
    <div className="relative isolate h-48 sm:h-60 lg:h-full lg:min-h-72">
      <LeafletMap lat={lat} lng={lng} nama={nama} />
      <a
        href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
        target="_blank"
        rel="noopener noreferrer"
        className="absolute right-3 top-3 z-[1000] inline-flex min-h-10 items-center gap-1 rounded-full bg-white px-3.5 text-xs font-medium text-ink-1 shadow-lux-2"
      >
        Buka peta
        <ArrowUpRight size={13} aria-hidden />
      </a>
    </div>
  );
}
