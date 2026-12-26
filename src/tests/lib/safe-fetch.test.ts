import dns from "node:dns";
import http from "node:http";
import { EventEmitter } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isPrivateAddress, safeFetchText } from "@/lib/safe-fetch";

const OPTIONS = { timeoutMs: 2_000, maxBytes: 1_000 };

afterEach(() => vi.restoreAllMocks());

/** Replaces the network: each URL answers with a status, headers and body. */
function stubHttp(pages: Record<string, { status: number; headers?: Record<string, string>; body?: string }>) {
  return vi.spyOn(http, "get").mockImplementation(((url: URL, _options: unknown, onResponse: (r: unknown) => void) => {
    const page = pages[url.href];
    const response = Object.assign(new EventEmitter(), {
      statusCode: page.status,
      headers: page.headers ?? {},
      destroy: () => undefined,
    });
    queueMicrotask(() => {
      onResponse(response);
      if (page.body) response.emit("data", Buffer.from(page.body));
      response.emit("end");
    });
    return new EventEmitter();
  }) as unknown as typeof http.get);
}

describe("isPrivateAddress", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0",
    "::1", "::", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "64:ff9b::7f00:1", "2002:7f00:1::"])("refuses %s", (ip) => {
    expect(isPrivateAddress(ip)).toBe(true);
  });

  it.each(["8.8.8.8", "172.32.0.1", "2606:4700:4700::1111"])("allows %s", (ip) => {
    expect(isPrivateAddress(ip)).toBe(false);
  });
});

describe("safeFetchText", () => {
  it.each(["http://127.0.0.1/", "http://[::1]/", "http://2130706433/", "http://localhost./", "http://[::ffff:10.0.0.1]/"])(
    "refuses %s before connecting", async (url) => {
      const get = vi.spyOn(http, "get");
      await expect(safeFetchText(url, OPTIONS)).rejects.toMatchObject({ reason: "private_ip_or_host" });
      expect(get).not.toHaveBeenCalled();
    });

  it("refuses a public name that resolves to a private address", async () => {
    vi.spyOn(dns, "lookup").mockImplementation(((_host: string, _options: unknown, done: (e: null, a: unknown) => void) =>
      done(null, [{ address: "10.0.0.5", family: 4 }])) as unknown as typeof dns.lookup);
    await expect(safeFetchText("http://desa.example.id/", OPTIONS)).rejects.toMatchObject({ reason: "private_ip_or_host" });
  });

  it("refuses a redirect to a private address", async () => {
    stubHttp({ "http://desa.example.id/": { status: 302, headers: { location: "http://169.254.169.254/latest" } } });
    await expect(safeFetchText("http://desa.example.id/", OPTIONS)).rejects.toMatchObject({ reason: "private_ip_or_host" });
  });

  it("follows a relative redirect and cuts a body that is too large", async () => {
    stubHttp({
      "http://desa.example.id/": { status: 301, headers: { location: "/profil" } },
      "http://desa.example.id/profil": { status: 200, headers: { "content-type": "text/html" }, body: "x".repeat(1_500) },
    });
    const page = await safeFetchText("http://desa.example.id/", OPTIONS);
    expect(page).toMatchObject({ status: 200, contentType: "text/html", truncated: true });
    expect(page.body).toHaveLength(1_000);
  });
});
