import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMockDb } from "../../../tests/helpers/mock-db";

const mock = createMockDb();

vi.mock("@/db", () => ({
  getDb: () => mock.db,
}));

const finalizeBattle = vi.fn();

vi.mock("./finalize", () => ({
  finalizeBattle: (...args: unknown[]) => finalizeBattle(...args),
}));

describe("finalizeDueBattles", () => {
  beforeEach(() => {
    mock.reset();
    finalizeBattle.mockReset();
  });

  it("finalizes each live battle that has ended", async () => {
    const now = new Date("2026-08-25T00:00:00.000Z");
    mock.enqueue([{ id: "b1" }, { id: "b2" }]);
    finalizeBattle
      .mockResolvedValueOnce({
        outcome: "defended",
        winnerId: "k",
        loserId: "c",
        battleId: "b1",
        reignId: "r1",
        defenses: 1,
      })
      .mockResolvedValueOnce({
        outcome: "dethroned",
        winnerId: "c",
        loserId: "k",
        battleId: "b2",
        reignId: "r2",
        previousReignId: "r1",
        defenses: 0,
      });

    const { finalizeDueBattles } = await import("./finalize-due");
    const result = await finalizeDueBattles({ db: mock.db as never, now });

    expect(finalizeBattle).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      processed: 2,
      defended: 1,
      dethroned: 1,
      alreadyFinalized: 0,
      rejected: 0,
      results: expect.any(Array),
    });
  });

  it("returns zeros when no battles are due", async () => {
    mock.enqueue([]);
    const { finalizeDueBattles } = await import("./finalize-due");
    const result = await finalizeDueBattles({ db: mock.db as never });
    expect(result.processed).toBe(0);
    expect(finalizeBattle).not.toHaveBeenCalled();
  });

  it("counts already_finalized and rejected outcomes", async () => {
    mock.enqueue([{ id: "b1" }, { id: "b2" }]);
    finalizeBattle
      .mockResolvedValueOnce({
        outcome: "already_finalized",
        winnerId: "k",
        battleId: "b1",
      })
      .mockResolvedValueOnce({ outcome: "rejected", reason: "reign_missing" });

    const { finalizeDueBattles } = await import("./finalize-due");
    const result = await finalizeDueBattles({
      db: mock.db as never,
      now: new Date("2026-08-25T00:00:00.000Z"),
    });

    expect(result).toMatchObject({
      processed: 2,
      alreadyFinalized: 1,
      rejected: 1,
      defended: 0,
      dethroned: 0,
    });
  });
});
