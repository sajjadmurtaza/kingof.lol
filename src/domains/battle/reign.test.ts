import { describe, it, expect } from "vitest";
import {
  determineCrownOutcome,
  loserProductIdForOutcome,
  winnerProductIdForOutcome,
} from "./reign";

describe("determineCrownOutcome", () => {
  it("defends when the king has more valid votes", () => {
    expect(determineCrownOutcome(10, 9)).toBe("defended");
  });

  it("dethrones when the challenger has more valid votes", () => {
    expect(determineCrownOutcome(9, 10)).toBe("dethroned");
  });

  it("defends on an exact tie (challenger must win outright)", () => {
    expect(determineCrownOutcome(50, 50)).toBe("defended");
    expect(determineCrownOutcome(0, 0)).toBe("defended");
  });
});

describe("winner/loser product helpers", () => {
  it("maps defended and dethroned sides", () => {
    expect(winnerProductIdForOutcome("defended", "k", "c")).toBe("k");
    expect(loserProductIdForOutcome("defended", "k", "c")).toBe("c");
    expect(winnerProductIdForOutcome("dethroned", "k", "c")).toBe("c");
    expect(loserProductIdForOutcome("dethroned", "k", "c")).toBe("k");
  });
});
