import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMockDb } from "../../../tests/helpers/mock-db";

const mock = createMockDb();
const tryGetDb = vi.fn(() => mock.db);

vi.mock("@/db", () => ({
  tryGetDb: () => tryGetDb(),
  getDb: () => mock.db,
}));

describe("getLiveBattleHomepage", () => {
  beforeEach(() => {
    mock.reset();
    tryGetDb.mockReset();
    tryGetDb.mockReturnValue(mock.db);
  });

  it("returns null when the database is unavailable", async () => {
    tryGetDb.mockReturnValue(null);
    const { getLiveBattleHomepage } = await import("./queries");
    await expect(getLiveBattleHomepage()).resolves.toBeNull();
  });

  it("returns null when no kingdom exists", async () => {
    mock.enqueue([]);
    const { getLiveBattleHomepage } = await import("./queries");
    await expect(getLiveBattleHomepage()).resolves.toBeNull();
  });

  it("returns null when no live battle exists", async () => {
    mock.enqueue([{ id: "k1", slug: "ai-coding", name: "King of AI Coding" }]);
    mock.enqueue([]);
    const { getLiveBattleHomepage } = await import("./queries");
    await expect(getLiveBattleHomepage()).resolves.toBeNull();
  });

  it("returns a full live battle homepage payload", async () => {
    mock.enqueue([{ id: "k1", slug: "ai-coding", name: "King of AI Coding" }]);
    mock.enqueue([
      {
        id: "b1",
        slug: "cursor-vs-windsurf",
        kingProductId: "p-king",
        challengerProductId: "p-chal",
        reignId: "r1",
        startsAt: new Date("2026-08-24T00:00:00Z"),
        endsAt: new Date("2026-08-25T00:00:00Z"),
        validKingVotes: 10,
        validChallengerVotes: 8,
        validVoteCount: 18,
      },
    ]);
    mock.enqueue([
      {
        id: "p-king",
        slug: "cursor",
        name: "Cursor",
        tagline: "AI editor",
        iconUrl: null,
        ogImageUrl: null,
        normalizedDomain: "cursor.com",
      },
    ]);
    mock.enqueue([
      {
        id: "p-chal",
        slug: "windsurf",
        name: "Windsurf",
        tagline: "AI agent",
        iconUrl: null,
        ogImageUrl: null,
        normalizedDomain: "windsurf.com",
      },
    ]);
    mock.enqueue([{ defenses: 12, startedAt: new Date("2026-07-01T00:00:00Z") }]);
    mock.enqueue([{ id: "w1" }]);
    mock.enqueue([
      {
        productId: "p-c1",
        supportCount: 3,
        sortOrder: 0,
        slug: "cline",
        name: "Cline",
        iconUrl: null,
        ogImageUrl: null,
        normalizedDomain: "cline.bot",
      },
    ]);

    const { getLiveBattleHomepage } = await import("./queries");
    const result = await getLiveBattleHomepage();

    expect(result).toMatchObject({
      battleId: "b1",
      kingdomName: "King of AI Coding",
      king: { slug: "cursor" },
      challenger: { slug: "windsurf" },
      defenses: 12,
      validVoteCount: 18,
      challengerWindowId: "w1",
      candidates: [{ slug: "cline", supportCount: 3 }],
    });
  });

  it("handles missing reign and open window", async () => {
    mock.enqueue([{ id: "k1", slug: "ai-coding", name: "King of AI Coding" }]);
    mock.enqueue([
      {
        id: "b1",
        slug: "x-vs-y",
        kingProductId: "p-king",
        challengerProductId: "p-chal",
        reignId: "r-missing",
        startsAt: null,
        endsAt: null,
        validKingVotes: 0,
        validChallengerVotes: 0,
        validVoteCount: 0,
      },
    ]);
    mock.enqueue([
      {
        id: "p-king",
        slug: "cursor",
        name: "Cursor",
        tagline: "AI editor",
        iconUrl: null,
        ogImageUrl: null,
        normalizedDomain: "cursor.com",
      },
    ]);
    mock.enqueue([
      {
        id: "p-chal",
        slug: "windsurf",
        name: "Windsurf",
        tagline: "AI agent",
        iconUrl: null,
        ogImageUrl: null,
        normalizedDomain: "windsurf.com",
      },
    ]);
    mock.enqueue([]); // reign missing
    mock.enqueue([]); // no open window

    const { getLiveBattleHomepage } = await import("./queries");
    const result = await getLiveBattleHomepage();
    expect(result).toMatchObject({
      battleId: "b1",
      defenses: 0,
      challengerWindowId: null,
      candidates: [],
    });
    expect(result?.reignStartedAt).toBeInstanceOf(Date);
  });

  it("returns null when king or challenger product is missing", async () => {
    mock.enqueue([{ id: "k1", slug: "ai-coding", name: "King of AI Coding" }]);
    mock.enqueue([
      {
        id: "b1",
        slug: "x-vs-y",
        kingProductId: "p-king",
        challengerProductId: "p-chal",
        reignId: null,
        startsAt: null,
        endsAt: null,
        validKingVotes: 0,
        validChallengerVotes: 0,
        validVoteCount: 0,
      },
    ]);
    mock.enqueue([]);
    mock.enqueue([]);

    const { getLiveBattleHomepage } = await import("./queries");
    await expect(getLiveBattleHomepage()).resolves.toBeNull();
  });

  it("returns null when a query throws", async () => {
    mock.db.select.mockImplementationOnce(() => {
      throw new Error("db down");
    });
    const { getLiveBattleHomepage } = await import("./queries");
    await expect(getLiveBattleHomepage()).resolves.toBeNull();
  });
});

describe("getBattleBySlug", () => {
  beforeEach(() => {
    mock.reset();
    tryGetDb.mockReset();
    tryGetDb.mockReturnValue(mock.db);
  });

  it("returns null when the database is unavailable", async () => {
    tryGetDb.mockReturnValue(null);
    const { getBattleBySlug } = await import("./queries");
    await expect(getBattleBySlug("cursor-vs-windsurf")).resolves.toBeNull();
  });

  it("returns null when the battle slug is missing", async () => {
    mock.enqueue([]);
    const { getBattleBySlug } = await import("./queries");
    await expect(getBattleBySlug("missing")).resolves.toBeNull();
  });

  it("returns battle detail with king and challenger", async () => {
    mock.enqueue([
      {
        id: "b1",
        slug: "cursor-vs-windsurf",
        status: "completed",
        startsAt: new Date("2026-08-24T00:00:00Z"),
        endsAt: new Date("2026-08-25T00:00:00Z"),
        finalizedAt: new Date("2026-08-25T00:01:00Z"),
        validKingVotes: 12,
        validChallengerVotes: 9,
        validVoteCount: 21,
        winnerProductId: "p-king",
        kingProductId: "p-king",
        challengerProductId: "p-chal",
        kingdomSlug: "ai-coding",
        kingdomName: "King of AI Coding",
      },
    ]);
    mock.enqueue([
      {
        id: "p-king",
        slug: "cursor",
        name: "Cursor",
        tagline: "AI editor",
        iconUrl: null,
        ogImageUrl: null,
        normalizedDomain: "cursor.com",
      },
    ]);
    mock.enqueue([
      {
        id: "p-chal",
        slug: "windsurf",
        name: "Windsurf",
        tagline: "AI agent",
        iconUrl: null,
        ogImageUrl: null,
        normalizedDomain: "windsurf.com",
      },
    ]);

    const { getBattleBySlug } = await import("./queries");
    const result = await getBattleBySlug("cursor-vs-windsurf");
    expect(result).toMatchObject({
      battleSlug: "cursor-vs-windsurf",
      status: "completed",
      kingdomName: "King of AI Coding",
      king: { slug: "cursor" },
      challenger: { slug: "windsurf" },
      validVoteCount: 21,
      winnerProductId: "p-king",
    });
  });

  it("returns null when king or challenger product is missing", async () => {
    mock.enqueue([
      {
        id: "b1",
        slug: "x-vs-y",
        status: "live",
        startsAt: null,
        endsAt: null,
        finalizedAt: null,
        validKingVotes: 0,
        validChallengerVotes: 0,
        validVoteCount: 0,
        winnerProductId: null,
        kingProductId: "p-king",
        challengerProductId: "p-chal",
        kingdomSlug: "ai-coding",
        kingdomName: "King of AI Coding",
      },
    ]);
    mock.enqueue([]);
    mock.enqueue([]);

    const { getBattleBySlug } = await import("./queries");
    await expect(getBattleBySlug("x-vs-y")).resolves.toBeNull();
  });

  it("returns null when a query throws", async () => {
    mock.db.select.mockImplementationOnce(() => {
      throw new Error("db down");
    });
    const { getBattleBySlug } = await import("./queries");
    await expect(getBattleBySlug("x")).resolves.toBeNull();
  });
});

describe("getPastReigns", () => {
  beforeEach(() => {
    mock.reset();
    tryGetDb.mockReset();
    tryGetDb.mockReturnValue(mock.db);
  });

  it("returns an empty list when the database is unavailable", async () => {
    tryGetDb.mockReturnValue(null);
    const { getPastReigns } = await import("./queries");
    await expect(getPastReigns()).resolves.toEqual([]);
  });

  it("maps ended reigns with product and kingdom names", async () => {
    mock.enqueue([
      {
        reignId: "r1",
        productId: "p1",
        productSlug: "cursor",
        productName: "Cursor",
        defenses: 5,
        startedAt: new Date("2026-07-01T00:00:00Z"),
        endedAt: new Date("2026-08-01T00:00:00Z"),
        kingdomSlug: "ai-coding",
        kingdomName: "King of AI Coding",
      },
      {
        reignId: "r-skip",
        productId: "p2",
        productSlug: "x",
        productName: "X",
        defenses: 0,
        startedAt: new Date("2026-06-01T00:00:00Z"),
        endedAt: null,
        kingdomSlug: "ai-coding",
        kingdomName: "King of AI Coding",
      },
    ]);

    const { getPastReigns } = await import("./queries");
    const result = await getPastReigns();
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      productName: "Cursor",
      defenses: 5,
      kingdomSlug: "ai-coding",
    });
    expect(result[0]?.endedAt).toBeInstanceOf(Date);
  });

  it("returns an empty list when a query throws", async () => {
    mock.db.select.mockImplementationOnce(() => {
      throw new Error("db down");
    });
    const { getPastReigns } = await import("./queries");
    await expect(getPastReigns()).resolves.toEqual([]);
  });
});

describe("getKingdomBySlug", () => {
  beforeEach(() => {
    mock.reset();
    tryGetDb.mockReset();
    tryGetDb.mockReturnValue(mock.db);
  });

  it("returns null when the database is unavailable", async () => {
    tryGetDb.mockReturnValue(null);
    const { getKingdomBySlug } = await import("./queries");
    await expect(getKingdomBySlug("ai-coding")).resolves.toBeNull();
  });

  it("returns null when the kingdom is missing", async () => {
    mock.enqueue([]);
    const { getKingdomBySlug } = await import("./queries");
    await expect(getKingdomBySlug("missing")).resolves.toBeNull();
  });

  it("returns a kingdom without a current king", async () => {
    mock.enqueue([
      {
        id: "k1",
        slug: "ai-coding",
        name: "King of AI Coding",
        description: "Daily crown fight",
        currentKingProductId: null,
      },
    ]);

    const { getKingdomBySlug } = await import("./queries");
    await expect(getKingdomBySlug("ai-coding")).resolves.toMatchObject({
      slug: "ai-coding",
      name: "King of AI Coding",
      currentKing: null,
    });
  });

  it("returns a kingdom with its current king product", async () => {
    mock.enqueue([
      {
        id: "k1",
        slug: "ai-coding",
        name: "King of AI Coding",
        description: null,
        currentKingProductId: "p-king",
      },
    ]);
    mock.enqueue([
      {
        id: "p-king",
        slug: "cursor",
        name: "Cursor",
        tagline: "AI editor",
        iconUrl: null,
        ogImageUrl: null,
        normalizedDomain: "cursor.com",
      },
    ]);

    const { getKingdomBySlug } = await import("./queries");
    const result = await getKingdomBySlug("ai-coding");
    expect(result?.currentKing).toMatchObject({ slug: "cursor", name: "Cursor" });
  });

  it("returns kingdom with null king when the product row is missing", async () => {
    mock.enqueue([
      {
        id: "k1",
        slug: "ai-coding",
        name: "King of AI Coding",
        description: null,
        currentKingProductId: "p-missing",
      },
    ]);
    mock.enqueue([]);

    const { getKingdomBySlug } = await import("./queries");
    await expect(getKingdomBySlug("ai-coding")).resolves.toMatchObject({
      currentKing: null,
    });
  });

  it("returns null when a query throws", async () => {
    mock.db.select.mockImplementationOnce(() => {
      throw new Error("db down");
    });
    const { getKingdomBySlug } = await import("./queries");
    await expect(getKingdomBySlug("ai-coding")).resolves.toBeNull();
  });
});
