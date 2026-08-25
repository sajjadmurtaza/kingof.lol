import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { getDb } from "@/db";
import { challengerCandidates, challengerSupports, challengerWindows, kingdoms } from "@/db/schema";

type Db = ReturnType<typeof getDb>;

export const DEFAULT_CALLOUT_ACTIVATION_HOURS = 3;

export type SupportChallengerResult =
  | {
      status: "accepted";
      visitorId: string;
      windowId: string;
      productId: string;
      supportCount: number;
    }
  | { status: "duplicate"; visitorId: string }
  | { status: "rejected"; reason: string; visitorId: string };

export type SupportChallengerInput = {
  db: Db;
  windowId: string;
  productId: string;
  visitorId: string;
  now?: Date;
};

/**
 * Cast one Next Challenger support for an open window.
 * One support per visitor per window. Cannot support the current King.
 */
export async function supportChallenger(
  input: SupportChallengerInput,
): Promise<SupportChallengerResult> {
  const { db, windowId, productId, visitorId } = input;
  const now = input.now ?? new Date();

  const [window] = await db
    .select({
      id: challengerWindows.id,
      status: challengerWindows.status,
      kingdomId: challengerWindows.kingdomId,
      opensAt: challengerWindows.opensAt,
      closesAt: challengerWindows.closesAt,
    })
    .from(challengerWindows)
    .where(eq(challengerWindows.id, windowId))
    .limit(1);

  if (!window) {
    return { status: "rejected", reason: "window_not_found", visitorId };
  }

  if (window.status !== "open") {
    return { status: "rejected", reason: "window_not_open", visitorId };
  }

  if (now < window.opensAt || now >= window.closesAt) {
    return { status: "rejected", reason: "window_closed", visitorId };
  }

  const [kingdom] = await db
    .select({ currentKingProductId: kingdoms.currentKingProductId })
    .from(kingdoms)
    .where(eq(kingdoms.id, window.kingdomId))
    .limit(1);

  if (kingdom?.currentKingProductId && kingdom.currentKingProductId === productId) {
    return { status: "rejected", reason: "cannot_support_king", visitorId };
  }

  const [candidate] = await db
    .select({
      id: challengerCandidates.id,
      status: challengerCandidates.status,
      supportCount: challengerCandidates.supportCount,
    })
    .from(challengerCandidates)
    .where(
      and(
        eq(challengerCandidates.windowId, windowId),
        eq(challengerCandidates.productId, productId),
      ),
    )
    .limit(1);

  if (!candidate || candidate.status !== "eligible") {
    return { status: "rejected", reason: "candidate_not_eligible", visitorId };
  }

  const [existing] = await db
    .select({ id: challengerSupports.id })
    .from(challengerSupports)
    .where(
      and(
        eq(challengerSupports.windowId, windowId),
        eq(challengerSupports.anonymousVisitorId, visitorId),
      ),
    )
    .limit(1);

  if (existing) {
    return { status: "duplicate", visitorId };
  }

  const inserted = await db
    .insert(challengerSupports)
    .values({
      windowId,
      productId,
      anonymousVisitorId: visitorId,
      status: "accepted",
    })
    .onConflictDoNothing()
    .returning({ id: challengerSupports.id });

  if (!inserted[0]) {
    return { status: "duplicate", visitorId };
  }

  await db
    .update(challengerCandidates)
    .set({
      supportCount: sql`${challengerCandidates.supportCount} + 1`,
    })
    .where(eq(challengerCandidates.id, candidate.id));

  return {
    status: "accepted",
    visitorId,
    windowId,
    productId,
    supportCount: candidate.supportCount + 1,
  };
}

export type SelectTopChallengerResult =
  | {
      status: "selected";
      windowId: string;
      productId: string;
      activationDeadlineAt: Date;
    }
  | { status: "already_closed"; windowId: string; productId: string | null }
  | { status: "rejected"; reason: string };

export type SelectTopChallengerInput = {
  db: Db;
  windowId: string;
  now?: Date;
  activationHours?: number;
};

/**
 * Close an open window and select the top eligible candidate by support, then sortOrder.
 * Sets activationDeadlineAt for Callout activation.
 */
export async function selectTopChallenger(
  input: SelectTopChallengerInput,
): Promise<SelectTopChallengerResult> {
  const { db, windowId } = input;
  const now = input.now ?? new Date();
  const activationHours = input.activationHours ?? DEFAULT_CALLOUT_ACTIVATION_HOURS;

  const [window] = await db
    .select({
      id: challengerWindows.id,
      status: challengerWindows.status,
      selectedProductId: challengerWindows.selectedProductId,
    })
    .from(challengerWindows)
    .where(eq(challengerWindows.id, windowId))
    .limit(1);

  if (!window) {
    return { status: "rejected", reason: "window_not_found" };
  }

  if (window.status !== "open" && window.status !== "selecting") {
    return {
      status: "already_closed",
      windowId,
      productId: window.selectedProductId,
    };
  }

  const candidates = await db
    .select({
      id: challengerCandidates.id,
      productId: challengerCandidates.productId,
      supportCount: challengerCandidates.supportCount,
      sortOrder: challengerCandidates.sortOrder,
    })
    .from(challengerCandidates)
    .where(
      and(eq(challengerCandidates.windowId, windowId), eq(challengerCandidates.status, "eligible")),
    )
    .orderBy(desc(challengerCandidates.supportCount), asc(challengerCandidates.sortOrder))
    .limit(1);

  const top = candidates[0];
  if (!top) {
    await db
      .update(challengerWindows)
      .set({ status: "completed", updatedAt: now })
      .where(eq(challengerWindows.id, windowId));
    return { status: "rejected", reason: "no_eligible_candidates" };
  }

  const activationDeadlineAt = new Date(now.getTime() + activationHours * 60 * 60 * 1000);

  await db
    .update(challengerCandidates)
    .set({
      status: "awaiting_callout",
      selectedAt: now,
    })
    .where(eq(challengerCandidates.id, top.id));

  await db
    .update(challengerWindows)
    .set({
      status: "closed",
      selectedProductId: top.productId,
      activationDeadlineAt,
      updatedAt: now,
    })
    .where(eq(challengerWindows.id, windowId));

  return {
    status: "selected",
    windowId,
    productId: top.productId,
    activationDeadlineAt,
  };
}

export type AdvanceActivationTimeoutResult =
  | {
      status: "advanced";
      windowId: string;
      expiredProductId: string;
      nextProductId: string;
      activationDeadlineAt: Date;
    }
  | { status: "completed"; windowId: string; reason: string }
  | { status: "noop"; reason: string }
  | { status: "rejected"; reason: string };

export type AdvanceActivationTimeoutInput = {
  db: Db;
  windowId: string;
  now?: Date;
  activationHours?: number;
};

/**
 * If activation deadline passed and selected candidate not activated,
 * expire them and offer the next eligible candidate by support rank.
 */
export async function advanceActivationTimeout(
  input: AdvanceActivationTimeoutInput,
): Promise<AdvanceActivationTimeoutResult> {
  const { db, windowId } = input;
  const now = input.now ?? new Date();
  const activationHours = input.activationHours ?? DEFAULT_CALLOUT_ACTIVATION_HOURS;

  const [window] = await db
    .select({
      id: challengerWindows.id,
      status: challengerWindows.status,
      selectedProductId: challengerWindows.selectedProductId,
      activationDeadlineAt: challengerWindows.activationDeadlineAt,
    })
    .from(challengerWindows)
    .where(eq(challengerWindows.id, windowId))
    .limit(1);

  if (!window) {
    return { status: "rejected", reason: "window_not_found" };
  }

  if (window.status !== "closed" || !window.selectedProductId || !window.activationDeadlineAt) {
    return { status: "noop", reason: "not_awaiting_activation" };
  }

  if (now < window.activationDeadlineAt) {
    return { status: "noop", reason: "deadline_not_reached" };
  }

  const [current] = await db
    .select({
      id: challengerCandidates.id,
      productId: challengerCandidates.productId,
      status: challengerCandidates.status,
    })
    .from(challengerCandidates)
    .where(
      and(
        eq(challengerCandidates.windowId, windowId),
        eq(challengerCandidates.productId, window.selectedProductId),
      ),
    )
    .limit(1);

  if (!current) {
    return { status: "rejected", reason: "selected_candidate_missing" };
  }

  if (current.status === "activated") {
    return { status: "noop", reason: "already_activated" };
  }

  await db
    .update(challengerCandidates)
    .set({ status: "expired", expiredAt: now })
    .where(eq(challengerCandidates.id, current.id));

  const nextRows = await db
    .select({
      id: challengerCandidates.id,
      productId: challengerCandidates.productId,
    })
    .from(challengerCandidates)
    .where(
      and(eq(challengerCandidates.windowId, windowId), eq(challengerCandidates.status, "eligible")),
    )
    .orderBy(desc(challengerCandidates.supportCount), asc(challengerCandidates.sortOrder))
    .limit(1);

  const next = nextRows[0];
  if (!next) {
    await db
      .update(challengerWindows)
      .set({
        status: "completed",
        selectedProductId: null,
        activationDeadlineAt: null,
        updatedAt: now,
      })
      .where(eq(challengerWindows.id, windowId));
    return {
      status: "completed",
      windowId,
      reason: "no_more_candidates",
    };
  }

  const activationDeadlineAt = new Date(now.getTime() + activationHours * 60 * 60 * 1000);

  await db
    .update(challengerCandidates)
    .set({ status: "awaiting_callout", selectedAt: now })
    .where(eq(challengerCandidates.id, next.id));

  await db
    .update(challengerWindows)
    .set({
      selectedProductId: next.productId,
      activationDeadlineAt,
      updatedAt: now,
    })
    .where(eq(challengerWindows.id, windowId));

  return {
    status: "advanced",
    windowId,
    expiredProductId: current.productId,
    nextProductId: next.productId,
    activationDeadlineAt,
  };
}

export type ProcessDueChallengerWindowsSummary = {
  closed: number;
  advanced: number;
  results: Array<SelectTopChallengerResult | AdvanceActivationTimeoutResult>;
};

/**
 * Close due open windows (closesAt <= now) and advance timed-out activations.
 */
export async function processDueChallengerWindows(
  db: Db,
  now = new Date(),
): Promise<ProcessDueChallengerWindowsSummary> {
  const openDue = await db
    .select({ id: challengerWindows.id })
    .from(challengerWindows)
    .where(eq(challengerWindows.status, "open"));

  const results: Array<SelectTopChallengerResult | AdvanceActivationTimeoutResult> = [];
  let closed = 0;
  let advanced = 0;

  for (const row of openDue) {
    const [full] = await db
      .select({ closesAt: challengerWindows.closesAt })
      .from(challengerWindows)
      .where(eq(challengerWindows.id, row.id))
      .limit(1);
    if (!full || now < full.closesAt) continue;
    const result = await selectTopChallenger({ db, windowId: row.id, now });
    results.push(result);
    if (result.status === "selected") closed += 1;
  }

  const closedWindows = await db
    .select({ id: challengerWindows.id })
    .from(challengerWindows)
    .where(eq(challengerWindows.status, "closed"));

  for (const row of closedWindows) {
    const result = await advanceActivationTimeout({ db, windowId: row.id, now });
    results.push(result);
    if (result.status === "advanced") advanced += 1;
  }

  return { closed, advanced, results };
}
