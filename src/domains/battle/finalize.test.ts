import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMockDb } from "../../../tests/helpers/mock-db";
import { finalizeBattle } from "./finalize";

const mock = createMockDb();

vi.mock("@/db", () => ({
  getDb: () => mock.db,
}));

const baseBattle = {
  id: "battle-1",
  kingdomId: "kingdom-1",
  slug: "cursor-vs-windsurf-2026-08-24",
  kingProductId: "king-1",
  challengerProductId: "challenger-1",
  reignId: "reign-1",
  status: "live" as const,
  validKingVotes: 100,
  validChallengerVotes: 90,
  validVoteCount: 190,
  winnerProductId: null as string | null,
};

const openReign = {
  id: "reign-1",
  kingdomId: "kingdom-1",
  productId: "king-1",
  defenses: 5,
  battlesFought: 5,
  endedAt: null as Date | null,
};

describe("finalizeBattle", () => {
  beforeEach(() => {
    mock.reset();
  });

  it("defends the crown when the king leads", async () => {
    mock.enqueue([baseBattle]);
    mock.enqueue([openReign]);

    const result = await finalizeBattle({ db: mock.db as never, battleId: "battle-1" });

    expect(result).toEqual({
      outcome: "defended",
      winnerId: "king-1",
      loserId: "challenger-1",
      battleId: "battle-1",
      reignId: "reign-1",
      defenses: 6,
    });
    expect(mock.db.update).toHaveBeenCalled();
    expect(mock.db.insert).toHaveBeenCalled();
  });

  it("defends on an exact tie", async () => {
    mock.enqueue([{ ...baseBattle, validKingVotes: 50, validChallengerVotes: 50 }]);
    mock.enqueue([openReign]);

    const result = await finalizeBattle({ db: mock.db as never, battleId: "battle-1" });

    expect(result.outcome).toBe("defended");
    if (result.outcome === "defended" || result.outcome === "dethroned") {
      expect(result.winnerId).toBe("king-1");
    }
  });

  it("dethrones the king and starts a new reign when the challenger wins", async () => {
    mock.enqueue([
      {
        ...baseBattle,
        validKingVotes: 40,
        validChallengerVotes: 60,
      },
    ]);
    mock.enqueue([openReign]);
    mock.enqueue([{ id: "reign-2" }]); // new reign returning

    const result = await finalizeBattle({ db: mock.db as never, battleId: "battle-1" });

    expect(result).toEqual({
      outcome: "dethroned",
      winnerId: "challenger-1",
      loserId: "king-1",
      battleId: "battle-1",
      reignId: "reign-2",
      previousReignId: "reign-1",
      defenses: 0,
    });
    expect(mock.db.insert).toHaveBeenCalled();
  });

  it("is idempotent when the battle is already completed", async () => {
    mock.enqueue([
      {
        ...baseBattle,
        status: "completed",
        winnerProductId: "king-1",
        validKingVotes: 100,
        validChallengerVotes: 90,
      },
    ]);

    const result = await finalizeBattle({ db: mock.db as never, battleId: "battle-1" });

    expect(result).toEqual({
      outcome: "already_finalized",
      winnerId: "king-1",
      battleId: "battle-1",
    });
    expect(mock.db.update).not.toHaveBeenCalled();
  });

  it("rejects unknown battles", async () => {
    mock.enqueue([]);

    const result = await finalizeBattle({ db: mock.db as never, battleId: "missing" });

    expect(result).toEqual({ outcome: "rejected", reason: "battle_not_found" });
  });

  it("rejects battles that are not live or completed", async () => {
    mock.enqueue([{ ...baseBattle, status: "scheduled" }]);

    const result = await finalizeBattle({ db: mock.db as never, battleId: "battle-1" });

    expect(result).toEqual({ outcome: "rejected", reason: "battle_not_finalizable" });
  });

  it("rejects live battles missing a reign id", async () => {
    mock.enqueue([{ ...baseBattle, reignId: null }]);

    const result = await finalizeBattle({ db: mock.db as never, battleId: "battle-1" });

    expect(result).toEqual({ outcome: "rejected", reason: "reign_missing" });
  });

  it("rejects when the reign row cannot be loaded", async () => {
    mock.enqueue([baseBattle]);
    mock.enqueue([]);

    const result = await finalizeBattle({ db: mock.db as never, battleId: "battle-1" });

    expect(result).toEqual({ outcome: "rejected", reason: "reign_missing" });
  });

  it("rejects when the linked reign is already ended", async () => {
    mock.enqueue([baseBattle]);
    mock.enqueue([{ ...openReign, endedAt: new Date("2026-01-01") }]);

    const result = await finalizeBattle({ db: mock.db as never, battleId: "battle-1" });

    expect(result).toEqual({ outcome: "rejected", reason: "reign_missing" });
  });

  it("rejects when creating the successor reign fails", async () => {
    mock.enqueue([
      {
        ...baseBattle,
        validKingVotes: 40,
        validChallengerVotes: 60,
      },
    ]);
    mock.enqueue([openReign]);
    mock.enqueue([]); // insert returning empty

    const result = await finalizeBattle({ db: mock.db as never, battleId: "battle-1" });

    expect(result).toEqual({ outcome: "rejected", reason: "reign_create_failed" });
  });

  it("falls back to king id when already finalized without winnerProductId", async () => {
    mock.enqueue([
      {
        ...baseBattle,
        status: "completed",
        winnerProductId: null,
      },
    ]);

    const result = await finalizeBattle({ db: mock.db as never, battleId: "battle-1" });

    expect(result).toEqual({
      outcome: "already_finalized",
      winnerId: "king-1",
      battleId: "battle-1",
    });
  });
});
