import { isBot } from "@/domains/clicks/tracking";

export type VoteRiskStatus = "valid" | "suspicious" | "rejected" | "invalid";

export type VoteRiskSignals = {
  userAgent: string | null;
  clientIp: string;
};

export type VoteRiskResult = {
  riskStatus: VoteRiskStatus;
  reason: string;
};

/**
 * Lightweight risk scoring for anonymous Crown Votes.
 * Exact thresholds stay server-side; do not expose formula details to clients.
 */
export function assessVoteRisk(signals: VoteRiskSignals): VoteRiskResult {
  if (isBot(signals.userAgent)) {
    return { riskStatus: "rejected", reason: "bot_or_missing_ua" };
  }

  if (!signals.clientIp || signals.clientIp === "0.0.0.0") {
    return { riskStatus: "suspicious", reason: "unknown_network" };
  }

  return { riskStatus: "valid", reason: "ok" };
}
