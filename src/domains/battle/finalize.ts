import { eq, sql } from "drizzle-orm";
import type { getDb } from "@/db";
import { battles, competitionEvents, kingdoms, reigns } from "@/db/schema";
import {
  determineCrownOutcome,
  loserProductIdForOutcome,
  winnerProductIdForOutcome,
  type CrownOutcome,
} from "./reign";

type Db = ReturnType<typeof getDb>;

export type FinalizeBattleResult =
  | {
      outcome: "defended";
      winnerId: string;
      loserId: string;
      battleId: string;
      reignId: string;
      defenses: number;
    }
  | {
      outcome: "dethroned";
      winnerId: string;
      loserId: string;
      battleId: string;
      reignId: string;
      previousReignId: string;
      defenses: number;
    }
  | {
      outcome: "already_finalized";
      winnerId: string;
      battleId: string;
    }
  | { outcome: "rejected"; reason: string };

export type FinalizeBattleInput = {
  db: Db;
  battleId: string;
  /** Injectable clock for tests */
  now?: Date;
};

/**
 * Idempotent Crown Battle finalization.
 * live → completed once; repeated calls return already_finalized.
 */
export async function finalizeBattle(input: FinalizeBattleInput): Promise<FinalizeBattleResult> {
  const { db, battleId } = input;
  const now = input.now ?? new Date();

  const [battle] = await db
    .select({
      id: battles.id,
      kingdomId: battles.kingdomId,
      kingProductId: battles.kingProductId,
      challengerProductId: battles.challengerProductId,
      reignId: battles.reignId,
      status: battles.status,
      validKingVotes: battles.validKingVotes,
      validChallengerVotes: battles.validChallengerVotes,
      winnerProductId: battles.winnerProductId,
    })
    .from(battles)
    .where(eq(battles.id, battleId))
    .limit(1);

  if (!battle) {
    return { outcome: "rejected", reason: "battle_not_found" };
  }

  if (battle.status === "completed") {
    return {
      outcome: "already_finalized",
      winnerId: battle.winnerProductId ?? battle.kingProductId,
      battleId: battle.id,
    };
  }

  if (battle.status !== "live") {
    return { outcome: "rejected", reason: "battle_not_finalizable" };
  }

  if (!battle.reignId) {
    return { outcome: "rejected", reason: "reign_missing" };
  }

  const [reign] = await db
    .select({
      id: reigns.id,
      kingdomId: reigns.kingdomId,
      productId: reigns.productId,
      defenses: reigns.defenses,
      battlesFought: reigns.battlesFought,
      endedAt: reigns.endedAt,
    })
    .from(reigns)
    .where(eq(reigns.id, battle.reignId))
    .limit(1);

  if (!reign || reign.endedAt) {
    return { outcome: "rejected", reason: "reign_missing" };
  }

  const outcome: CrownOutcome = determineCrownOutcome(
    battle.validKingVotes,
    battle.validChallengerVotes,
  );
  const winnerId = winnerProductIdForOutcome(
    outcome,
    battle.kingProductId,
    battle.challengerProductId,
  );
  const loserId = loserProductIdForOutcome(
    outcome,
    battle.kingProductId,
    battle.challengerProductId,
  );

  if (outcome === "defended") {
    const defenses = reign.defenses + 1;

    await db
      .update(battles)
      .set({
        status: "completed",
        finalizedAt: now,
        winnerProductId: winnerId,
        loserProductId: loserId,
        updatedAt: now,
      })
      .where(eq(battles.id, battleId));

    await db
      .update(reigns)
      .set({
        defenses: sql`${reigns.defenses} + 1`,
        battlesFought: sql`${reigns.battlesFought} + 1`,
      })
      .where(eq(reigns.id, reign.id));

    await db.insert(competitionEvents).values({
      battleId: battle.id,
      kingdomId: battle.kingdomId,
      eventType: "crown_defended",
      payloadJson: JSON.stringify({
        winnerId,
        loserId,
        defenses,
        validKingVotes: battle.validKingVotes,
        validChallengerVotes: battle.validChallengerVotes,
      }),
      publicVisible: true,
    });

    return {
      outcome: "defended",
      winnerId,
      loserId,
      battleId: battle.id,
      reignId: reign.id,
      defenses,
    };
  }

  // Dethroned: archive reign, crown challenger, start new reign
  await db
    .update(battles)
    .set({
      status: "completed",
      finalizedAt: now,
      winnerProductId: winnerId,
      loserProductId: loserId,
      updatedAt: now,
    })
    .where(eq(battles.id, battleId));

  await db
    .update(reigns)
    .set({
      endedAt: now,
      endingReason: "dethroned",
      battlesFought: sql`${reigns.battlesFought} + 1`,
    })
    .where(eq(reigns.id, reign.id));

  const [newReign] = await db
    .insert(reigns)
    .values({
      kingdomId: battle.kingdomId,
      productId: winnerId,
      startedAt: now,
      defenses: 0,
      battlesFought: 0,
      previousReignId: reign.id,
    })
    .returning({ id: reigns.id });

  if (!newReign) {
    return { outcome: "rejected", reason: "reign_create_failed" };
  }

  await db.update(reigns).set({ successorReignId: newReign.id }).where(eq(reigns.id, reign.id));

  await db
    .update(kingdoms)
    .set({
      currentKingProductId: winnerId,
      updatedAt: now,
    })
    .where(eq(kingdoms.id, battle.kingdomId));

  await db.insert(competitionEvents).values({
    battleId: battle.id,
    kingdomId: battle.kingdomId,
    eventType: "dethroned",
    payloadJson: JSON.stringify({
      previousKingId: loserId,
      newKingId: winnerId,
      previousReignId: reign.id,
      newReignId: newReign.id,
      validKingVotes: battle.validKingVotes,
      validChallengerVotes: battle.validChallengerVotes,
    }),
    publicVisible: true,
  });

  await db.insert(competitionEvents).values({
    battleId: battle.id,
    kingdomId: battle.kingdomId,
    eventType: "new_king",
    payloadJson: JSON.stringify({
      kingId: winnerId,
      reignId: newReign.id,
      kingdomId: battle.kingdomId,
    }),
    publicVisible: true,
  });

  return {
    outcome: "dethroned",
    winnerId,
    loserId,
    battleId: battle.id,
    reignId: newReign.id,
    previousReignId: reign.id,
    defenses: 0,
  };
}
