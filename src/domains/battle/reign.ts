/**
 * Crown outcome rules for a finished battle.
 * Exact tie → incumbent King retains the Crown (challenger must win outright).
 */
export type CrownOutcome = "defended" | "dethroned";

export function determineCrownOutcome(
  validKingVotes: number,
  validChallengerVotes: number,
): CrownOutcome {
  if (validChallengerVotes > validKingVotes) {
    return "dethroned";
  }
  return "defended";
}

export function winnerProductIdForOutcome(
  outcome: CrownOutcome,
  kingProductId: string,
  challengerProductId: string,
): string {
  return outcome === "dethroned" ? challengerProductId : kingProductId;
}

export function loserProductIdForOutcome(
  outcome: CrownOutcome,
  kingProductId: string,
  challengerProductId: string,
): string {
  return outcome === "dethroned" ? kingProductId : challengerProductId;
}
