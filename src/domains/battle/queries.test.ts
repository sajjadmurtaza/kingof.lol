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
