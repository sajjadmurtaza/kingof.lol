import { and, eq, lte } from "drizzle-orm";
import type { getDb } from "@/db";
import { battles } from "@/db/schema";
import { finalizeBattle, type FinalizeBattleResult } from "./finalize";

type Db = ReturnType<typeof getDb>;

export type FinalizeDueSummary = {
  processed: number;
  defended: number;
  dethroned: number;
  alreadyFinalized: number;
  rejected: number;
  results: FinalizeBattleResult[];
};

/**
 * Finalize every live Crown Battle whose endsAt is at or before `now`.
 * Each battle is finalized idempotently via finalizeBattle.
 */
export async function finalizeDueBattles(input: {
  db: Db;
  now?: Date;
}): Promise<FinalizeDueSummary> {
  const now = input.now ?? new Date();
  const { db } = input;

  const due = await db
    .select({ id: battles.id })
    .from(battles)
    .where(and(eq(battles.status, "live"), lte(battles.endsAt, now)));

  const results: FinalizeBattleResult[] = [];
  let defended = 0;
  let dethroned = 0;
  let alreadyFinalized = 0;
  let rejected = 0;

  for (const row of due) {
    const result = await finalizeBattle({ db, battleId: row.id, now });
    results.push(result);
    if (result.outcome === "defended") defended += 1;
    else if (result.outcome === "dethroned") dethroned += 1;
    else if (result.outcome === "already_finalized") alreadyFinalized += 1;
    else rejected += 1;
  }

  return {
    processed: results.length,
    defended,
    dethroned,
    alreadyFinalized,
    rejected,
    results,
  };
}
