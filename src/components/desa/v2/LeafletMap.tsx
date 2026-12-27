"use client";

import { MapContainer, Marker, TileLayer } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const pin = L.divIcon({
  className: "",
  html: '<span style="display:block;width:18px;height:18px;border-radius:9999px;background:#4F46E5;box-shadow:0 0 0 4px rgba(255,255,255,.95),0 3px 10px rgba(15,23,42,.35)"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

export default function LeafletMap({ lat, lng, nama }: { lat: number; lng: number; nama: string }) {
  return (
    <MapContainer
      center={[lat, lng]}
      zoom={13}
      scrollWheelZoom={false}
      // On a phone, a draggable map traps the finger that wants to scroll the page.
      dragging={!L.Browser.mobile}
      zoomControl={!L.Browser.mobile}
      style={{ height: "100%", width: "100%" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Marker position={[lat, lng]} icon={pin} alt={`Lokasi ${nama}`} />
    </MapContainer>
  );
}
