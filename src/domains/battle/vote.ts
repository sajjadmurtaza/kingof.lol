import { createHash } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import type { getDb } from "@/db";
import { battles, votes } from "@/db/schema";
import { getClientIp, hashIp } from "@/domains/clicks/tracking";
import { assessVoteRisk } from "./risk";

type Db = ReturnType<typeof getDb>;

export type BattleVoteSummary = {
  battleId: string;
  validKingVotes: number;
  validChallengerVotes: number;
  validVoteCount: number;
};

export type CastCrownVoteResult =
  | {
      status: "accepted";
      riskStatus: "valid" | "suspicious";
      visitorId: string;
      selectedProductId: string;
      summary: BattleVoteSummary;
    }
  | { status: "duplicate"; visitorId: string }
  | { status: "rejected"; reason: string; visitorId: string };

export type CastCrownVoteInput = {
  db: Db;
  battleId: string;
  productId: string;
  visitorId: string;
  request: Request;
};

function hashUserAgent(userAgent: string): string {
  return createHash("sha256").update(userAgent).digest("hex");
}

/**
 * Cast one Crown Vote for a live battle.
 * Only riskStatus=valid increments denormalized battle counters.
 */
export async function castCrownVote(input: CastCrownVoteInput): Promise<CastCrownVoteResult> {
  const { db, battleId, productId, visitorId, request } = input;

  const [battle] = await db
    .select({
      id: battles.id,
      status: battles.status,
      kingProductId: battles.kingProductId,
      challengerProductId: battles.challengerProductId,
      validKingVotes: battles.validKingVotes,
      validChallengerVotes: battles.validChallengerVotes,
      validVoteCount: battles.validVoteCount,
    })
    .from(battles)
    .where(eq(battles.id, battleId))
    .limit(1);

  if (!battle) {
    return { status: "rejected", reason: "battle_not_found", visitorId };
  }

  if (battle.status !== "live") {
    return { status: "rejected", reason: "battle_not_live", visitorId };
  }

  if (productId !== battle.kingProductId && productId !== battle.challengerProductId) {
    return { status: "rejected", reason: "product_not_in_battle", visitorId };
  }

  const userAgent = request.headers.get("user-agent");
  const clientIp = getClientIp(request);
  const risk = assessVoteRisk({ userAgent, clientIp });

  if (risk.riskStatus === "rejected" || risk.riskStatus === "invalid") {
    return { status: "rejected", reason: risk.reason, visitorId };
  }

  const [existing] = await db
    .select({ id: votes.id })
    .from(votes)
    .where(and(eq(votes.battleId, battleId), eq(votes.anonymousVisitorId, visitorId)))
    .limit(1);

  if (existing) {
    return { status: "duplicate", visitorId };
  }

  const inserted = await db
    .insert(votes)
    .values({
      battleId,
      selectedProductId: productId,
      anonymousVisitorId: visitorId,
      riskStatus: risk.riskStatus,
      networkHash: hashIp(clientIp),
      userAgentHash: hashUserAgent(userAgent!),
      metadataJson: JSON.stringify({ reason: risk.reason }),
    })
    .onConflictDoNothing()
    .returning({ id: votes.id });

  if (!inserted[0]) {
    return { status: "duplicate", visitorId };
  }

  let validKingVotes = battle.validKingVotes;
  let validChallengerVotes = battle.validChallengerVotes;
  let validVoteCount = battle.validVoteCount;

  if (risk.riskStatus === "valid") {
    const isKing = productId === battle.kingProductId;
    validKingVotes = battle.validKingVotes + (isKing ? 1 : 0);
    validChallengerVotes = battle.validChallengerVotes + (isKing ? 0 : 1);
    validVoteCount = battle.validVoteCount + 1;

    await db
      .update(battles)
      .set({
        validKingVotes: sql`${battles.validKingVotes} + ${isKing ? 1 : 0}`,
        validChallengerVotes: sql`${battles.validChallengerVotes} + ${isKing ? 0 : 1}`,
        validVoteCount: sql`${battles.validVoteCount} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(battles.id, battleId));
  }

  return {
    status: "accepted",
    riskStatus: risk.riskStatus,
    visitorId,
    selectedProductId: productId,
    summary: {
      battleId,
      validKingVotes,
      validChallengerVotes,
      validVoteCount,
    },
  };
}
