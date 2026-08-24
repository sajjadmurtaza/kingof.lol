import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createMockDb } from "../helpers/mock-db";
import { VISITOR_COOKIE_NAME, signVisitorId } from "@/domains/battle/visitor";

const mock = createMockDb();

vi.mock("@/db", () => ({
  getDb: () => mock.db,
}));

const castCrownVote = vi.fn();
vi.mock("@/domains/battle/vote", () => ({
  castCrownVote: (...args: unknown[]) => castCrownVote(...args),
}));

const finalizeDueBattles = vi.fn();
vi.mock("@/domains/battle/finalize-due", () => ({
  finalizeDueBattles: (...args: unknown[]) => finalizeDueBattles(...args),
}));

vi.mock("@/lib/slack", () => ({
  notifySlack: vi.fn(),
}));

function attachHeaders(req: Request, overrides: Record<string, string | null>): Request {
  const originalGet = req.headers.get.bind(req.headers);
  vi.spyOn(req.headers, "get").mockImplementation((name: string) => {
    const key = name.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(overrides, key)) {
      return overrides[key] ?? null;
    }
    return originalGet(name);
  });
  return req;
}

describe("POST /api/vote", () => {
  beforeEach(() => {
    mock.reset();
    castCrownVote.mockReset();
    vi.stubEnv("VISITOR_COOKIE_SECRET", "test-visitor-secret-at-least-32-chars!!");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://kingof.lol");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("accepts a valid vote and sets visitor cookie when missing", async () => {
    castCrownVote.mockResolvedValue({
      status: "accepted",
      riskStatus: "valid",
      visitorId: "v1",
      selectedProductId: "king-1",
      summary: {
        battleId: "battle-1",
        validKingVotes: 1,
        validChallengerVotes: 0,
        validVoteCount: 1,
      },
    });

    const { POST } = await import("@/app/api/vote/route");
    const res = await POST(
      attachHeaders(
        new Request("https://kingof.lol/api/vote", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
            "x-forwarded-for": "203.0.113.10",
          },
          body: JSON.stringify({ battleId: "battle-1", productId: "king-1" }),
        }),
        { origin: "https://kingof.lol" },
      ),
    );

    expect(res.status).toBe(200);
    const setCookies =
      typeof res.headers.getSetCookie === "function"
        ? res.headers.getSetCookie()
        : [res.headers.get("set-cookie")].filter((v): v is string => Boolean(v));
    expect(setCookies.some((c) => c.includes(`${VISITOR_COOKIE_NAME}=`))).toBe(true);
    await expect(res.json()).resolves.toMatchObject({ status: "accepted" });
  });

  it("returns 409 on duplicate without overwriting an existing cookie", async () => {
    const visitorId = "11111111-1111-4111-8111-111111111111";
    const token = signVisitorId(visitorId);
    castCrownVote.mockResolvedValue({ status: "duplicate", visitorId });

    const { POST } = await import("@/app/api/vote/route");
    const res = await POST(
      attachHeaders(
        new Request("https://kingof.lol/api/vote", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
            "x-forwarded-for": "203.0.113.10",
          },
          body: JSON.stringify({ battleId: "battle-1", productId: "king-1" }),
        }),
        {
          origin: "https://kingof.lol",
          cookie: `${VISITOR_COOKIE_NAME}=${token}`,
        },
      ),
    );

    expect(res.status).toBe(409);
    const setCookies =
      typeof res.headers.getSetCookie === "function"
        ? res.headers.getSetCookie()
        : [res.headers.get("set-cookie")].filter((v): v is string => Boolean(v));
    expect(setCookies.every((c) => !c.startsWith(`${VISITOR_COOKIE_NAME}=`))).toBe(true);
    expect(setCookies.some((c) => c.includes("ko_voted="))).toBe(true);
  });

  it("rejects cross-site Origin", async () => {
    const { POST } = await import("@/app/api/vote/route");
    const res = await POST(
      attachHeaders(
        new Request("https://kingof.lol/api/vote", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ battleId: "battle-1", productId: "king-1" }),
        }),
        { origin: "https://evil.example" },
      ),
    );
    expect(res.status).toBe(403);
    expect(castCrownVote).not.toHaveBeenCalled();
  });

  it("rejects missing fields and invalid JSON", async () => {
    const { POST } = await import("@/app/api/vote/route");
    const missing = await POST(
      attachHeaders(
        new Request("https://kingof.lol/api/vote", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ battleId: "battle-1" }),
        }),
        { origin: "https://kingof.lol" },
      ),
    );
    expect(missing.status).toBe(400);

    const badJson = await POST(
      attachHeaders(
        new Request("https://kingof.lol/api/vote", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{",
        }),
        { origin: "https://kingof.lol" },
      ),
    );
    expect(badJson.status).toBe(400);
  });

  it("returns 400 when castCrownVote rejects", async () => {
    castCrownVote.mockResolvedValue({
      status: "rejected",
      reason: "battle_not_live",
      visitorId: "v1",
    });
    const { POST } = await import("@/app/api/vote/route");
    const res = await POST(
      attachHeaders(
        new Request("https://kingof.lol/api/vote", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
            "x-forwarded-for": "203.0.113.10",
          },
          body: JSON.stringify({ battleId: "battle-1", productId: "king-1" }),
        }),
        { origin: "https://kingof.lol" },
      ),
    );
    expect(res.status).toBe(400);
  });

  it("returns 500 when castCrownVote throws", async () => {
    castCrownVote.mockRejectedValue(new Error("boom"));
    const { POST } = await import("@/app/api/vote/route");
    const res = await POST(
      attachHeaders(
        new Request("https://kingof.lol/api/vote", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ battleId: "battle-1", productId: "king-1" }),
        }),
        { origin: "https://kingof.lol" },
      ),
    );
    expect(res.status).toBe(500);
  });
});

describe("GET /api/cron/finalize-battles", () => {
  beforeEach(() => {
    finalizeDueBattles.mockReset();
    delete process.env.CRON_SECRET;
  });

  it("enforces CRON_SECRET when set", async () => {
    process.env.CRON_SECRET = "secret";
    const { GET } = await import("@/app/api/cron/finalize-battles/route");
    const unauthorized = await GET(new Request("https://kingof.lol/api/cron/finalize-battles"));
    expect(unauthorized.status).toBe(401);

    finalizeDueBattles.mockResolvedValue({
      processed: 1,
      defended: 1,
      dethroned: 0,
      alreadyFinalized: 0,
      rejected: 0,
      results: [],
    });

    const ok = await GET(
      new Request("https://kingof.lol/api/cron/finalize-battles", {
        headers: { authorization: "Bearer secret" },
      }),
    );
    expect(ok.status).toBe(200);
    await expect(ok.json()).resolves.toMatchObject({ success: true, processed: 1 });
  });

  it("returns 500 when finalizeDueBattles throws", async () => {
    finalizeDueBattles.mockRejectedValue(new Error("db down"));
    const { GET } = await import("@/app/api/cron/finalize-battles/route");
    const res = await GET(new Request("https://kingof.lol/api/cron/finalize-battles"));
    expect(res.status).toBe(500);
  });
});
