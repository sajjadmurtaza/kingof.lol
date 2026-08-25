import { and, asc, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { tryGetDb } from "@/db";
import {
  battles,
  challengerCandidates,
  challengerWindows,
  kingdoms,
  products,
  reigns,
} from "@/db/schema";

export type BattleProductCard = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  iconUrl: string | null;
  ogImageUrl: string | null;
  normalizedDomain: string;
};

export type ChallengerCandidateCard = {
  productId: string;
  slug: string;
  name: string;
  iconUrl: string | null;
  ogImageUrl: string | null;
  normalizedDomain: string;
  supportCount: number;
  sortOrder: number;
};

export type LiveBattleHomepage = {
  battleId: string;
  battleSlug: string;
  kingdomSlug: string;
  kingdomName: string;
  startsAt: Date | null;
  endsAt: Date | null;
  validKingVotes: number;
  validChallengerVotes: number;
  validVoteCount: number;
  king: BattleProductCard;
  challenger: BattleProductCard;
  defenses: number;
  reignStartedAt: Date;
  challengerWindowId: string | null;
  candidates: ChallengerCandidateCard[];
};

function mapProduct(row: {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  iconUrl: string | null;
  ogImageUrl: string | null;
  normalizedDomain: string;
}): BattleProductCard {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    tagline: row.tagline,
    iconUrl: row.iconUrl,
    ogImageUrl: row.ogImageUrl,
    normalizedDomain: row.normalizedDomain,
  };
}

/**
 * Load the single live Crown Battle for homepage (V1: one Kingdom).
 */
export async function getLiveBattleHomepage(
  kingdomSlug = "ai-coding",
): Promise<LiveBattleHomepage | null> {
  const db = tryGetDb();
  if (!db) return null;

  try {
    const [kingdom] = await db
      .select({
        id: kingdoms.id,
        slug: kingdoms.slug,
        name: kingdoms.name,
      })
      .from(kingdoms)
      .where(and(eq(kingdoms.slug, kingdomSlug), eq(kingdoms.active, true)))
      .limit(1);

    if (!kingdom) return null;

    const [battle] = await db
      .select({
        id: battles.id,
        slug: battles.slug,
        kingProductId: battles.kingProductId,
        challengerProductId: battles.challengerProductId,
        reignId: battles.reignId,
        startsAt: battles.startsAt,
        endsAt: battles.endsAt,
        validKingVotes: battles.validKingVotes,
        validChallengerVotes: battles.validChallengerVotes,
        validVoteCount: battles.validVoteCount,
      })
      .from(battles)
      .where(and(eq(battles.kingdomId, kingdom.id), eq(battles.status, "live")))
      .orderBy(desc(battles.startsAt))
      .limit(1);

    if (!battle) return null;

    const [kingRow] = await db
      .select({
        id: products.id,
        slug: products.slug,
        name: products.name,
        tagline: products.tagline,
        iconUrl: products.iconUrl,
        ogImageUrl: products.ogImageUrl,
        normalizedDomain: products.normalizedDomain,
      })
      .from(products)
      .where(eq(products.id, battle.kingProductId))
      .limit(1);

    const [challengerRow] = await db
      .select({
        id: products.id,
        slug: products.slug,
        name: products.name,
        tagline: products.tagline,
        iconUrl: products.iconUrl,
        ogImageUrl: products.ogImageUrl,
        normalizedDomain: products.normalizedDomain,
      })
      .from(products)
      .where(eq(products.id, battle.challengerProductId))
      .limit(1);

    if (!kingRow || !challengerRow) return null;

    let defenses = 0;
    let reignStartedAt = battle.startsAt ?? new Date();
    if (battle.reignId) {
      const [reign] = await db
        .select({
          defenses: reigns.defenses,
          startedAt: reigns.startedAt,
        })
        .from(reigns)
        .where(and(eq(reigns.id, battle.reignId), isNull(reigns.endedAt)))
        .limit(1);
      if (reign) {
        defenses = reign.defenses;
        reignStartedAt = reign.startedAt;
      }
    }

    const [window] = await db
      .select({ id: challengerWindows.id })
      .from(challengerWindows)
      .where(and(eq(challengerWindows.kingdomId, kingdom.id), eq(challengerWindows.status, "open")))
      .orderBy(desc(challengerWindows.opensAt))
      .limit(1);

    let candidates: ChallengerCandidateCard[] = [];
    if (window) {
      const rows = await db
        .select({
          productId: challengerCandidates.productId,
          supportCount: challengerCandidates.supportCount,
          sortOrder: challengerCandidates.sortOrder,
          slug: products.slug,
          name: products.name,
          iconUrl: products.iconUrl,
          ogImageUrl: products.ogImageUrl,
          normalizedDomain: products.normalizedDomain,
        })
        .from(challengerCandidates)
        .innerJoin(products, eq(challengerCandidates.productId, products.id))
        .where(eq(challengerCandidates.windowId, window.id))
        .orderBy(asc(challengerCandidates.sortOrder), desc(challengerCandidates.supportCount))
        .limit(5);

      candidates = rows.map((r) => ({
        productId: r.productId,
        slug: r.slug,
        name: r.name,
        iconUrl: r.iconUrl,
        ogImageUrl: r.ogImageUrl,
        normalizedDomain: r.normalizedDomain,
        supportCount: r.supportCount,
        sortOrder: r.sortOrder,
      }));
    }

    return {
      battleId: battle.id,
      battleSlug: battle.slug,
      kingdomSlug: kingdom.slug,
      kingdomName: kingdom.name,
      startsAt: battle.startsAt,
      endsAt: battle.endsAt,
      validKingVotes: battle.validKingVotes,
      validChallengerVotes: battle.validChallengerVotes,
      validVoteCount: battle.validVoteCount,
      king: mapProduct(kingRow),
      challenger: mapProduct(challengerRow),
      defenses,
      reignStartedAt,
      challengerWindowId: window?.id ?? null,
      candidates,
    };
  } catch {
    return null;
  }
}

export type BattleDetail = {
  battleId: string;
  battleSlug: string;
  status: string;
  startsAt: Date | null;
  endsAt: Date | null;
  finalizedAt: Date | null;
  validKingVotes: number;
  validChallengerVotes: number;
  validVoteCount: number;
  winnerProductId: string | null;
  kingdomSlug: string;
  kingdomName: string;
  king: BattleProductCard;
  challenger: BattleProductCard;
};

/**
 * Load a Crown Battle by public slug (any status) for detail + OG pages.
 */
export async function getBattleBySlug(slug: string): Promise<BattleDetail | null> {
  const db = tryGetDb();
  if (!db) return null;

  try {
    const [row] = await db
      .select({
        id: battles.id,
        slug: battles.slug,
        status: battles.status,
        startsAt: battles.startsAt,
        endsAt: battles.endsAt,
        finalizedAt: battles.finalizedAt,
        validKingVotes: battles.validKingVotes,
        validChallengerVotes: battles.validChallengerVotes,
        validVoteCount: battles.validVoteCount,
        winnerProductId: battles.winnerProductId,
        kingProductId: battles.kingProductId,
        challengerProductId: battles.challengerProductId,
        kingdomSlug: kingdoms.slug,
        kingdomName: kingdoms.name,
      })
      .from(battles)
      .innerJoin(kingdoms, eq(battles.kingdomId, kingdoms.id))
      .where(eq(battles.slug, slug))
      .limit(1);

    if (!row) return null;

    const [kingRow] = await db
      .select({
        id: products.id,
        slug: products.slug,
        name: products.name,
        tagline: products.tagline,
        iconUrl: products.iconUrl,
        ogImageUrl: products.ogImageUrl,
        normalizedDomain: products.normalizedDomain,
      })
      .from(products)
      .where(eq(products.id, row.kingProductId))
      .limit(1);

    const [challengerRow] = await db
      .select({
        id: products.id,
        slug: products.slug,
        name: products.name,
        tagline: products.tagline,
        iconUrl: products.iconUrl,
        ogImageUrl: products.ogImageUrl,
        normalizedDomain: products.normalizedDomain,
      })
      .from(products)
      .where(eq(products.id, row.challengerProductId))
      .limit(1);

    if (!kingRow || !challengerRow) return null;

    return {
      battleId: row.id,
      battleSlug: row.slug,
      status: row.status,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      finalizedAt: row.finalizedAt,
      validKingVotes: row.validKingVotes,
      validChallengerVotes: row.validChallengerVotes,
      validVoteCount: row.validVoteCount,
      winnerProductId: row.winnerProductId,
      kingdomSlug: row.kingdomSlug,
      kingdomName: row.kingdomName,
      king: mapProduct(kingRow),
      challenger: mapProduct(challengerRow),
    };
  } catch {
    return null;
  }
}

export type PastReign = {
  reignId: string;
  productId: string;
  productSlug: string;
  productName: string;
  defenses: number;
  startedAt: Date;
  endedAt: Date;
  kingdomSlug: string;
  kingdomName: string;
};

/**
 * Past Crown reigns (endedAt set) for Hall of Kings, newest first.
 */
export async function getPastReigns(limit = 50): Promise<PastReign[]> {
  const db = tryGetDb();
  if (!db) return [];

  try {
    const rows = await db
      .select({
        reignId: reigns.id,
        productId: reigns.productId,
        productSlug: products.slug,
        productName: products.name,
        defenses: reigns.defenses,
        startedAt: reigns.startedAt,
        endedAt: reigns.endedAt,
        kingdomSlug: kingdoms.slug,
        kingdomName: kingdoms.name,
      })
      .from(reigns)
      .innerJoin(products, eq(reigns.productId, products.id))
      .innerJoin(kingdoms, eq(reigns.kingdomId, kingdoms.id))
      .where(isNotNull(reigns.endedAt))
      .orderBy(desc(reigns.endedAt))
      .limit(limit);

    return rows
      .filter((r): r is typeof r & { endedAt: Date } => r.endedAt != null)
      .map((r) => ({
        reignId: r.reignId,
        productId: r.productId,
        productSlug: r.productSlug,
        productName: r.productName,
        defenses: r.defenses,
        startedAt: r.startedAt,
        endedAt: r.endedAt,
        kingdomSlug: r.kingdomSlug,
        kingdomName: r.kingdomName,
      }));
  } catch {
    return [];
  }
}

export type KingdomPageData = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  currentKing: BattleProductCard | null;
};

/**
 * Kingdom landing: name + current King (if crowned).
 */
export async function getKingdomBySlug(slug: string): Promise<KingdomPageData | null> {
  const db = tryGetDb();
  if (!db) return null;

  try {
    const [kingdom] = await db
      .select({
        id: kingdoms.id,
        slug: kingdoms.slug,
        name: kingdoms.name,
        description: kingdoms.description,
        currentKingProductId: kingdoms.currentKingProductId,
      })
      .from(kingdoms)
      .where(and(eq(kingdoms.slug, slug), eq(kingdoms.active, true)))
      .limit(1);

    if (!kingdom) return null;

    let currentKing: BattleProductCard | null = null;
    if (kingdom.currentKingProductId) {
      const [kingRow] = await db
        .select({
          id: products.id,
          slug: products.slug,
          name: products.name,
          tagline: products.tagline,
          iconUrl: products.iconUrl,
          ogImageUrl: products.ogImageUrl,
          normalizedDomain: products.normalizedDomain,
        })
        .from(products)
        .where(eq(products.id, kingdom.currentKingProductId))
        .limit(1);
      if (kingRow) currentKing = mapProduct(kingRow);
    }

    return {
      id: kingdom.id,
      slug: kingdom.slug,
      name: kingdom.name,
      description: kingdom.description,
      currentKing,
    };
  } catch {
    return null;
  }
}
