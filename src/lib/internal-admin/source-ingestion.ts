import { autoMapFromText } from "@/lib/intake/auto-mapping";
import {
  BlockedUrlError,
  parsePublicUrl,
  safeFetchText,
  type BlockedReason,
  type SafeFetchResult,
} from "@/lib/safe-fetch";

const FETCH_TIMEOUT_MS = 15_000;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const LOGIN_HINTS = ["login", "signin", "masuk", "auth", "oauth"];

const BLOCKED_MESSAGES: Record<BlockedReason, string> = {
  invalid_url: "URL sumber tidak valid.",
  unsafe_scheme: "Hanya URL http/https yang diizinkan.",
  private_ip_or_host: "URL lokal/private tidak boleh dipakai untuk ingestion.",
};

function extractHtmlText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function validateSourceUrlForIngestion(rawUrl: string) {
  let url: URL;
  try {
    url = parsePublicUrl(rawUrl);
  } catch (error) {
    const reason = error instanceof BlockedUrlError ? error.reason : "invalid_url";
    return { ok: false as const, error: BLOCKED_MESSAGES[reason] };
  }

  if (LOGIN_HINTS.some((token) => url.pathname.toLowerCase().includes(token))) {
    return { ok: false as const, error: "Halaman login/protected tidak boleh dipakai untuk ingestion." };
  }

  return { ok: true as const, url };
}

export async function fetchSourceIngestionPreview(sourceUrl: string) {
  const validated = validateSourceUrlForIngestion(sourceUrl);
  if (!validated.ok) {
    return validated;
  }

  let page: SafeFetchResult;
  try {
    page = await safeFetchText(validated.url.href, {
      timeoutMs: FETCH_TIMEOUT_MS,
      maxBytes: MAX_RESPONSE_BYTES,
      headers: {
        "User-Agent": "PantauDesaSourceIngestionBot/1.0 (+review-first; internal-admin)",
        Accept: "text/html,application/xhtml+xml,text/plain,application/json;q=0.9,*/*;q=0.8",
      },
    });
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof BlockedUrlError
        ? BLOCKED_MESSAGES[error.reason]
        : "Sumber tidak bisa dihubungi. Cek URL atau coba lagi nanti.",
    };
  }

  if (page.status < 200 || page.status > 299) {
    return {
      ok: false as const,
      error: `Sumber merespons ${page.status}. Cek URL atau coba lagi nanti.`,
    };
  }
  if (page.truncated) {
    return { ok: false as const, error: "Halaman sumber terlalu besar (maksimal 5 MB)." };
  }

  const contentType = page.contentType || "unknown";
  const rawBody = page.body;
  const extractedText = contentType.includes("html")
    ? extractHtmlText(rawBody)
    : rawBody.replace(/\s+/g, " ").trim();

  if (!extractedText) {
    return { ok: false as const, error: "Konten sumber kosong atau belum bisa diekstrak." };
  }

  const suggestedValues = autoMapFromText(extractedText).fields;

  return {
    ok: true as const,
    sourceUrl: validated.url.toString(),
    contentType,
    extractedText,
    suggestedValues,
    extractedMeta: {
      contentType,
      fetchedAt: new Date().toISOString(),
      length: extractedText.length,
    },
  };
}
