import { and, asc, desc, eq, isNull } from "drizzle-orm";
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
