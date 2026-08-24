import { describe, it, expect, afterEach, vi } from "vitest";
import { assertVoteOriginAllowed } from "./origin";

function headersWithOrigin(origin: string | null) {
  return {
    get(name: string) {
      return name.toLowerCase() === "origin" ? origin : null;
    },
  };
}

describe("assertVoteOriginAllowed", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows requests with no Origin (direct API / curl)", () => {
    expect(assertVoteOriginAllowed({ headers: headersWithOrigin(null) })).toEqual({ ok: true });
  });

  it("allows matching Origin", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://kingof.lol");
    expect(assertVoteOriginAllowed({ headers: headersWithOrigin("https://kingof.lol") })).toEqual({
      ok: true,
    });
  });

  it("rejects cross-site Origin", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://kingof.lol");
    expect(assertVoteOriginAllowed({ headers: headersWithOrigin("https://evil.example") })).toEqual(
      {
        ok: false,
        reason: "origin_not_allowed",
      },
    );
  });

  it("rejects malformed Origin", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://kingof.lol");
    expect(assertVoteOriginAllowed({ headers: headersWithOrigin("not-a-url") })).toEqual({
      ok: false,
      reason: "origin_not_allowed",
    });
  });
});
