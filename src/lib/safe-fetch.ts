/**
 * Fetch for URLs typed by users. Refuses private/internal addresses.
 *
 * The address check runs inside the socket's DNS lookup, so the address that is
 * checked is the address that is used, on every redirect hop. Global fetch()
 * offers no such hook, which is why this uses node:http directly.
 */
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net, { type LookupFunction } from "node:net";

const blocked = new net.BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(address, prefix, "ipv4");

// Only 2000::/3 is public IPv6. 6to4 (2002::/16) and Teredo (2001::/32) embed IPv4.
const publicV6 = new net.BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
const tunnelV6 = new net.BlockList();
tunnelV6.addSubnet("2002::", 16, "ipv6");
tunnelV6.addSubnet("2001::", 32, "ipv6");

export type BlockedReason = "invalid_url" | "unsafe_scheme" | "private_ip_or_host";

export class BlockedUrlError extends Error {
  constructor(readonly reason: BlockedReason) {
    super(reason);
  }
}

export function isPrivateAddress(address: string): boolean {
  if (net.isIPv4(address)) return blocked.check(address, "ipv4");
  if (net.isIPv6(address)) return !publicV6.check(address, "ipv6") || tunnelV6.check(address, "ipv6");
  return true;
}

/** Checks what the URL text alone can tell. DNS results are checked on connect. */
export function parsePublicUrl(rawUrl: string | URL, base?: URL): URL {
  let url: URL;
  try {
    url = new URL(rawUrl, base);
  } catch {
    throw new BlockedUrlError("invalid_url");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new BlockedUrlError("unsafe_scheme");

  const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
  if (net.isIP(host) ? isPrivateAddress(host) : /(^|\.)(localhost|local|internal)$/.test(host)) {
    throw new BlockedUrlError("private_ip_or_host");
  }
  return url;
}

const publicLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "");
    if (addresses.length === 0 || addresses.some((entry) => isPrivateAddress(entry.address))) {
      return callback(new BlockedUrlError("private_ip_or_host"), "");
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

export interface SafeFetchResult {
  status: number;
  contentType: string;
  body: string;
  truncated: boolean;
}

interface SafeFetchOptions {
  timeoutMs: number;
  maxBytes: number;
  headers?: Record<string, string>;
}

const MAX_REDIRECTS = 5;

/** GET a public page as text. Throws BlockedUrlError for refused addresses. */
export async function safeFetchText(rawUrl: string, options: SafeFetchOptions): Promise<SafeFetchResult> {
  const signal = AbortSignal.timeout(options.timeoutMs);
  let url = parsePublicUrl(rawUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const result = await requestOnce(url, options, signal);
    if (!("location" in result)) return result;
    url = parsePublicUrl(result.location, url);
  }
  throw new Error("too_many_redirects");
}

function requestOnce(
  url: URL,
  { headers, maxBytes }: SafeFetchOptions,
  signal: AbortSignal,
): Promise<SafeFetchResult | { location: string }> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const request = client.get(url, { headers, signal, lookup: publicLookup, agent: false }, (response) => {
      const status = response.statusCode ?? 0;
      const { location } = response.headers;
      if ([301, 302, 303, 307, 308].includes(status) && location) {
        response.destroy();
        return resolve({ location });
      }

      const chunks: Buffer[] = [];
      let received = 0;
      const finish = (truncated: boolean) => resolve({
        status,
        contentType: response.headers["content-type"] ?? "",
        body: Buffer.concat(chunks).subarray(0, maxBytes).toString("utf8"),
        truncated,
      });
      response.on("data", (chunk: Buffer) => {
        chunks.push(chunk);
        received += chunk.length;
        if (received > maxBytes) {
          finish(true);
          response.destroy();
        }
      });
      response.on("end", () => finish(false));
      response.on("error", reject);
    });
    request.on("error", reject);
  });
}
