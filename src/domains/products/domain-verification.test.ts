import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockDb } from "../../../tests/helpers/mock-db";
import {
  buildDomainVerificationToken,
  checkDomainVerification,
  issueDomainVerification,
} from "./domain-verification";

const mock = createMockDb();
const token = "ko_verify_testtokenvalue000000000000";
const tokenHash = createHash("sha256").update(token).digest("hex");

beforeEach(() => {
  mock.reset();
});

describe("issueDomainVerification", () => {
  it("issues a token with DNS/meta/well-known instructions", async () => {
    mock.enqueue([{ id: "p1", normalizedDomain: "example.com" }]);
    mock.enqueue([{ id: "v1" }]);

    const result = await issueDomainVerification({
      db: mock.db as never,
      productId: "p1",
      now: new Date("2026-08-25T00:00:00Z"),
    });

    expect(result.status).toBe("issued");
    if (result.status === "issued") {
      expect(result.token.startsWith("ko_verify_")).toBe(true);
      expect(result.instructions.dnsTxtHost).toBe("_kingof.example.com");
      expect(result.instructions.wellKnownBody).toBe(result.token);
    }
  });

  it("rejects unknown products and insert failures", async () => {
    mock.enqueue([]);
    expect(
      await issueDomainVerification({ db: mock.db as never, productId: "missing" }),
    ).toMatchObject({ reason: "product_not_found" });

    mock.enqueue([{ id: "p1", normalizedDomain: "example.com" }]);
    mock.enqueue([]);
    expect(await issueDomainVerification({ db: mock.db as never, productId: "p1" })).toMatchObject({
      reason: "insert_failed",
    });
  });
});

describe("checkDomainVerification", () => {
  it("verifies via DNS TXT", async () => {
    mock.enqueue([{ id: "p1", normalizedDomain: "example.com", url: "https://example.com" }]);
    mock.enqueue([
      {
        id: "v1",
        method: "dns_txt",
        tokenHash,
        expiresAt: new Date("2026-08-26T00:00:00Z"),
        status: "pending",
      },
    ]);

    const result = await checkDomainVerification({
      db: mock.db as never,
      productId: "p1",
      now: new Date("2026-08-25T12:00:00Z"),
      resolveTxt: async () => [[token]],
    });

    expect(result).toMatchObject({ status: "verified", method: "dns_txt" });
  });

  it("verifies via meta tag when DNS misses", async () => {
    mock.enqueue([{ id: "p1", normalizedDomain: "example.com", url: "https://example.com" }]);
    mock.enqueue([
      {
        id: "v1",
        method: "meta_tag",
        tokenHash,
        expiresAt: new Date("2026-08-26T00:00:00Z"),
        status: "pending",
      },
    ]);

    const result = await checkDomainVerification({
      db: mock.db as never,
      productId: "p1",
      now: new Date("2026-08-25T12:00:00Z"),
      resolveTxt: async () => {
        throw new Error("ENOTFOUND");
      },
      httpGet: async (url) => {
        if (url.includes("well-known")) return { ok: false, text: "" };
        return {
          ok: true,
          text: `<html><meta name="kingof-verification" content="${token}" /></html>`,
        };
      },
    });

    expect(result).toMatchObject({ status: "verified", method: "meta_tag" });
  });

  it("verifies via well-known file", async () => {
    mock.enqueue([{ id: "p1", normalizedDomain: "example.com", url: "https://example.com" }]);
    mock.enqueue([
      {
        id: "v1",
        method: "well_known",
        tokenHash,
        expiresAt: new Date("2026-08-26T00:00:00Z"),
        status: "pending",
      },
    ]);

    const result = await checkDomainVerification({
      db: mock.db as never,
      productId: "p1",
      now: new Date("2026-08-25T12:00:00Z"),
      resolveTxt: async () => [],
      httpGet: async (url) => {
        if (url.includes("well-known")) return { ok: true, text: token };
        return { ok: true, text: "<html></html>" };
      },
    });

    expect(result).toMatchObject({ status: "verified", method: "well_known" });
  });

  it("handles missing product, no pending, expired, and not found", async () => {
    mock.enqueue([]);
    expect(await checkDomainVerification({ db: mock.db as never, productId: "x" })).toMatchObject({
      reason: "product_not_found",
    });

    mock.enqueue([{ id: "p1", normalizedDomain: "example.com", url: "https://example.com" }]);
    mock.enqueue([]);
    expect(await checkDomainVerification({ db: mock.db as never, productId: "p1" })).toMatchObject({
      reason: "no_pending_verification",
    });

    mock.enqueue([{ id: "p1", normalizedDomain: "example.com", url: "https://example.com" }]);
    mock.enqueue([
      {
        id: "v1",
        method: "dns_txt",
        tokenHash,
        expiresAt: new Date("2026-08-24T00:00:00Z"),
        status: "pending",
      },
    ]);
    expect(
      await checkDomainVerification({
        db: mock.db as never,
        productId: "p1",
        now: new Date("2026-08-25T00:00:00Z"),
      }),
    ).toMatchObject({ reason: "verification_expired" });

    mock.enqueue([{ id: "p1", normalizedDomain: "example.com", url: "https://example.com" }]);
    mock.enqueue([
      {
        id: "v1",
        method: "dns_txt",
        tokenHash,
        expiresAt: new Date("2026-08-26T00:00:00Z"),
        status: "pending",
      },
    ]);
    expect(
      await checkDomainVerification({
        db: mock.db as never,
        productId: "p1",
        now: new Date("2026-08-25T00:00:00Z"),
        resolveTxt: async () => [],
        httpGet: async () => ({ ok: false, text: "" }),
      }),
    ).toMatchObject({ status: "pending", reason: "token_not_found" });
  });

  it("covers default now, alt meta attribute order, and httpGet ok:false", async () => {
    mock.enqueue([{ id: "p1", normalizedDomain: "example.com", url: "https://example.com" }]);
    mock.enqueue([
      {
        id: "v1",
        method: "meta_tag",
        tokenHash,
        expiresAt: new Date(Date.now() + 60_000),
        status: "pending",
      },
    ]);
    expect(
      await checkDomainVerification({
        db: mock.db as never,
        productId: "p1",
        resolveTxt: async () => {
          throw new Error("ENOTFOUND");
        },
        httpGet: async () => ({
          ok: true,
          text: `<meta content="${token}" name="kingof-verification" />`,
        }),
      }),
    ).toMatchObject({ status: "verified", method: "meta_tag" });

    mock.enqueue([{ id: "p1", normalizedDomain: "example.com", url: "https://example.com" }]);
    mock.enqueue([
      {
        id: "v1",
        method: "dns_txt",
        tokenHash,
        expiresAt: new Date(Date.now() + 60_000),
        status: "pending",
      },
    ]);
    expect(
      await checkDomainVerification({
        db: mock.db as never,
        productId: "p1",
        resolveTxt: async () => [],
        httpGet: async () => ({ ok: false, text: "" }),
      }),
    ).toMatchObject({ status: "pending" });
  });

  it("uses global fetch when httpGet is not injected", async () => {
    mock.enqueue([{ id: "p1", normalizedDomain: "example.com", url: "https://example.com" }]);
    mock.enqueue([
      {
        id: "v1",
        method: "meta_tag",
        tokenHash,
        expiresAt: new Date("2026-08-26T00:00:00Z"),
        status: "pending",
      },
    ]);

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).includes("well-known")) {
          return { ok: false, text: async () => "" };
        }
        return {
          ok: true,
          text: async () => `<meta name="kingof-verification" content="${token}" />`,
        };
      }),
    );

    const result = await checkDomainVerification({
      db: mock.db as never,
      productId: "p1",
      now: new Date("2026-08-25T12:00:00Z"),
      resolveTxt: async () => {
        throw new Error("ENOTFOUND");
      },
    });

    expect(result).toMatchObject({ status: "verified", method: "meta_tag" });
    vi.unstubAllGlobals();
  });

  it("returns null from global fetch when response is not ok", async () => {
    mock.enqueue([{ id: "p1", normalizedDomain: "example.com", url: "https://example.com" }]);
    mock.enqueue([
      {
        id: "v1",
        method: "weird",
        tokenHash,
        expiresAt: new Date("2026-08-26T00:00:00Z"),
        status: "pending",
      },
    ]);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, text: async () => "" })),
    );
    expect(
      await checkDomainVerification({
        db: mock.db as never,
        productId: "p1",
        now: new Date("2026-08-25T12:00:00Z"),
        resolveTxt: async () => [["not-the-token"]],
      }),
    ).toMatchObject({ status: "pending" });
    vi.unstubAllGlobals();
  });

  it("treats fetch failures as misses", async () => {
    mock.enqueue([{ id: "p1", normalizedDomain: "example.com", url: "https://example.com" }]);
    mock.enqueue([
      {
        id: "v1",
        method: "dns_txt",
        tokenHash,
        expiresAt: new Date("2026-08-26T00:00:00Z"),
        status: "pending",
      },
    ]);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network");
      }),
    );
    expect(
      await checkDomainVerification({
        db: mock.db as never,
        productId: "p1",
        now: new Date("2026-08-25T12:00:00Z"),
        resolveTxt: async () => [],
      }),
    ).toMatchObject({ status: "pending" });
    vi.unstubAllGlobals();
  });

  it("builds unpredictable tokens", () => {
    expect(buildDomainVerificationToken()).not.toEqual(buildDomainVerificationToken());
  });

  it("exposes defaultResolveTxt", async () => {
    const { defaultResolveTxt } = await import("./domain-verification");
    await expect(defaultResolveTxt("invalid.invalid")).rejects.toBeTruthy();
  });
});
