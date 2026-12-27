import { SITE_URL } from "@/lib/site-url";
import type { MetadataRoute } from "next";

const BASE_URL = SITE_URL;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/desa-admin/",
        "/profil/saya",
        "/login",
        "/daftar",
        "/lupa-pin",
        "/api/",
        "/internal-admin/",
      ],
    },
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
