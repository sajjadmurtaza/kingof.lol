import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMockDb } from "../../../tests/helpers/mock-db";
import { castCrownVote } from "./vote";

const mock = createMockDb();

vi.mock("@/db", () => ({
  getDb: () => mock.db,
}));

const liveBattle = {
  id: "battle-1",
  status: "live" as const,
  kingProductId: "king-1",
  challengerProductId: "challenger-1",
  validKingVotes: 0,
  validChallengerVotes: 0,
  validVoteCount: 0,
};

function humanRequest(): Request {
  return new Request("https://kingof.lol/api/vote", {
    method: "POST",
    headers: {
      "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
      "x-forwarded-for": "203.0.113.50",
    },
  });
}

describe("castCrownVote", () => {
  beforeEach(() => {
    mock.reset();
  });

  it("accepts the first valid vote for the king", async () => {
    mock.enqueue([liveBattle]);
    mock.enqueue([]); // no existing vote
    mock.enqueue([{ id: "vote-1" }]); // insert returning

    const result = await castCrownVote({
      db: mock.db as never,
      battleId: "battle-1",
      productId: "king-1",
      visitorId: "visitor-1",
      request: humanRequest(),
    });

    expect(result).toEqual({
      status: "accepted",
      riskStatus: "valid",
      visitorId: "visitor-1",
      selectedProductId: "king-1",
      summary: {
        battleId: "battle-1",
        validKingVotes: 1,
        validChallengerVotes: 0,
        validVoteCount: 1,
      },
    });
    expect(mock.db.update).toHaveBeenCalled();
  });

  it("rejects a duplicate visitor vote", async () => {
    mock.enqueue([liveBattle]);
    mock.enqueue([{ id: "existing" }]);

    const result = await castCrownVote({
      db: mock.db as never,
      battleId: "battle-1",
      productId: "king-1",
      visitorId: "visitor-1",
      request: humanRequest(),
    });

    expect(result).toEqual({ status: "duplicate", visitorId: "visitor-1" });
    expect(mock.db.insert).not.toHaveBeenCalled();
  });

  it("rejects votes for products not in the battle", async () => {
    mock.enqueue([liveBattle]);

    const result = await castCrownVote({
      db: mock.db as never,
      battleId: "battle-1",
      productId: "other-product",
      visitorId: "visitor-1",
      request: humanRequest(),
    });

    expect(result).toEqual({
      status: "rejected",
      reason: "product_not_in_battle",
      visitorId: "visitor-1",
    });
  });

  it("rejects votes when battle is not live", async () => {
    mock.enqueue([{ ...liveBattle, status: "completed" }]);

    const result = await castCrownVote({
      db: mock.db as never,
      battleId: "battle-1",
      productId: "king-1",
      visitorId: "visitor-1",
      request: humanRequest(),
    });

    expect(result).toEqual({
      status: "rejected",
      reason: "battle_not_live",
      visitorId: "visitor-1",
    });
  });

  it("rejects votes for a missing battle", async () => {
    mock.enqueue([]);

    const result = await castCrownVote({
      db: mock.db as never,
      battleId: "missing",
      productId: "king-1",
      visitorId: "visitor-1",
      request: humanRequest(),
    });

    expect(result).toEqual({
      status: "rejected",
      reason: "battle_not_found",
      visitorId: "visitor-1",
    });
  });

  it("rejects bot user-agents without recording a vote", async () => {
    mock.enqueue([liveBattle]);

    const result = await castCrownVote({
      db: mock.db as never,
      battleId: "battle-1",
      productId: "king-1",
      visitorId: "visitor-1",
      request: new Request("https://kingof.lol/api/vote", {
        method: "POST",
        headers: {
          "user-agent": "curl/8.0",
          "x-forwarded-for": "203.0.113.50",
        },
      }),
    });

    expect(result).toEqual({
      status: "rejected",
      reason: "bot_or_missing_ua",
      visitorId: "visitor-1",
    });
    expect(mock.db.insert).not.toHaveBeenCalled();
  });

  it("records suspicious votes without incrementing valid counts", async () => {
    mock.enqueue([liveBattle]);
    mock.enqueue([]);
    mock.enqueue([{ id: "vote-s" }]);

    const result = await castCrownVote({
      db: mock.db as never,
      battleId: "battle-1",
      productId: "challenger-1",
      visitorId: "visitor-2",
      request: new Request("https://kingof.lol/api/vote", {
        method: "POST",
        headers: {
          "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
          // no forwarded IP → 0.0.0.0
        },
      }),
    });

    expect(result.status).toBe("accepted");
    if (result.status === "accepted") {
      expect(result.riskStatus).toBe("suspicious");
      expect(result.summary.validVoteCount).toBe(0);
      expect(result.summary.validChallengerVotes).toBe(0);
    }
    expect(mock.db.update).not.toHaveBeenCalled();
  });

  it("accepts a valid vote for the challenger", async () => {
    mock.enqueue([liveBattle]);
    mock.enqueue([]);
    mock.enqueue([{ id: "vote-c" }]);

    const result = await castCrownVote({
      db: mock.db as never,
      battleId: "battle-1",
      productId: "challenger-1",
      visitorId: "visitor-c",
      request: humanRequest(),
    });

    expect(result).toEqual({
      status: "accepted",
      riskStatus: "valid",
      visitorId: "visitor-c",
      selectedProductId: "challenger-1",
      summary: {
        battleId: "battle-1",
        validKingVotes: 0,
        validChallengerVotes: 1,
        validVoteCount: 1,
      },
    });
    expect(mock.db.update).toHaveBeenCalled();
  });

  it("treats unique-constraint races as duplicate", async () => {
    mock.enqueue([liveBattle]);
    mock.enqueue([]);
    mock.enqueue([]); // insert returning empty → conflict

    const result = await castCrownVote({
      db: mock.db as never,
      battleId: "battle-1",
      productId: "king-1",
      visitorId: "visitor-1",
      request: humanRequest(),
    });

    expect(result).toEqual({ status: "duplicate", visitorId: "visitor-1" });
  });
});
