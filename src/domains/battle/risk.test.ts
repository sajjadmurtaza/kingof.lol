import { describe, it, expect } from "vitest";
import { assessVoteRisk, type VoteRiskSignals } from "./risk";

function base(overrides: Partial<VoteRiskSignals> = {}): VoteRiskSignals {
  return {
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
    clientIp: "203.0.113.10",
    ...overrides,
  };
}

describe("assessVoteRisk", () => {
  it("marks missing or bot user-agents as rejected", () => {
    expect(assessVoteRisk(base({ userAgent: null })).riskStatus).toBe("rejected");
    expect(assessVoteRisk(base({ userAgent: "curl/8.0" })).riskStatus).toBe("rejected");
    expect(assessVoteRisk(base({ userAgent: "Googlebot/2.1" })).riskStatus).toBe("rejected");
  });

  it("marks short user-agents as rejected", () => {
    expect(assessVoteRisk(base({ userAgent: "short" })).riskStatus).toBe("rejected");
  });

  it("marks unknown client IP as suspicious", () => {
    expect(assessVoteRisk(base({ clientIp: "0.0.0.0" })).riskStatus).toBe("suspicious");
  });

  it("accepts a normal browser vote as valid", () => {
    expect(assessVoteRisk(base()).riskStatus).toBe("valid");
  });
});
