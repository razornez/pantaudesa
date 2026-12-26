/**
 * Website token check — safe single-page fetch with SSRF protection.
 * No crawler. No recursive fetch. Timeout + size limit enforced.
 */

import { createHash } from "crypto";
import { BlockedUrlError, safeFetchText } from "@/lib/safe-fetch";

const FETCH_TIMEOUT_MS = 8_000;
const MAX_RESPONSE_BYTES = 256 * 1024; // 256 KB

export interface WebsiteCheckResult {
  found: boolean;
  blocked: boolean;
  reason?: string;
  bodySnippet?: string;
}

export function makeWebsiteTokenPayload(rawToken: string): string {
  // Token is placed as a meta tag or TXT-like payload on the desa website
  return `pantaudesa-verification=${rawToken}`;
}

export function hashWebsiteToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export async function checkWebsiteForToken(
  websiteUrl: string,
  rawToken: string,
): Promise<WebsiteCheckResult> {
  try {
    const page = await safeFetchText(websiteUrl, {
      timeoutMs: FETCH_TIMEOUT_MS,
      maxBytes: MAX_RESPONSE_BYTES,
      headers: { "User-Agent": "PantauDesa-Verify/1.0" },
    });

    if (page.status < 200 || page.status > 299) {
      return { found: false, blocked: false, reason: `http_${page.status}` };
    }
    // Only text pages can hold the token
    if (!page.contentType.includes("text/")) {
      return { found: false, blocked: false, reason: "non_text_response" };
    }

    return {
      found: page.body.includes(makeWebsiteTokenPayload(rawToken)),
      blocked: false,
      bodySnippet: page.body.slice(0, 200),
    };
  } catch (err) {
    if (err instanceof BlockedUrlError) return { found: false, blocked: true, reason: err.reason };
    const timedOut = err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError");
    return { found: false, blocked: false, reason: timedOut ? "timeout" : "fetch_error" };
  }
}
