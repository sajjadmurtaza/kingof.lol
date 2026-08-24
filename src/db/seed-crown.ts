/**
 * Seed King of AI Coding: kingdom, reign, live crown battle, challenger window.
 *
 * Reuses existing approved products when possible; otherwise inserts a small AI Coding pool.
 *
 * Usage:
 *   npm run db:seed:crown
 *   CONFIRM_CROWN_SEED=1 DATABASE_URL="postgresql://..." npm run db:seed:crown
 */
import { createHash, randomBytes } from "node:crypto";
import { and, eq, inArray, ne } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const host = (() => {
  try {
    return new URL(DATABASE_URL.replace(/^postgresql:/, "postgres:")).hostname;
  } catch {
    return "unknown";
  }
})();

const isLocal = /localhost|127\.0\.0\.1/i.test(host);
if (!isLocal && process.env.CONFIRM_CROWN_SEED !== "1") {
  console.error(
    `Refusing to seed against non-local DB (${host}).\n` +
      `Re-run with CONFIRM_CROWN_SEED=1 if you intend to write production.`,
  );
  process.exit(1);
}

const db = drizzle({ connection: DATABASE_URL, schema });

const KINGDOM_SLUG = "ai-coding";
const KINGDOM_NAME = "King of AI Coding";

const DEFAULT_CONFIG = JSON.stringify({
  timezone: "UTC",
  resultVisibility: "after_vote",
  battleDurationHours: 24,
  challengerSupportClosesHourUtc: 18,
  calloutActivationHours: 3,
});

type SeedProduct = {
  slug: string;
  name: string;
  tagline: string;
  url: string;
  normalizedUrl: string;
  normalizedDomain: string;
  iconUrl: string;
  xHandle: string;
};

/** Preferred roster for the first Crown Battle season (created only if missing). */
const CROWN_ROSTER: SeedProduct[] = [
  {
    slug: "cursor",
    name: "Cursor",
    tagline: "The AI code editor",
    url: "https://cursor.com",
    normalizedUrl: "cursor.com",
    normalizedDomain: "cursor.com",
    iconUrl: "https://www.google.com/s2/favicons?domain=cursor.com&sz=128",
    xHandle: "cursor_ai",
  },
  {
    slug: "windsurf",
    name: "Windsurf",
    tagline: "AI coding, agent-first",
    url: "https://windsurf.com",
    normalizedUrl: "windsurf.com",
    normalizedDomain: "windsurf.com",
    iconUrl: "https://www.google.com/s2/favicons?domain=windsurf.com&sz=128",
    xHandle: "windsurf_ai",
  },
  {
    slug: "cline",
    name: "Cline",
    tagline: "Autonomous coding agent in your IDE",
    url: "https://cline.bot",
    normalizedUrl: "cline.bot",
    normalizedDomain: "cline.bot",
    iconUrl: "https://www.google.com/s2/favicons?domain=cline.bot&sz=128",
    xHandle: "cline",
  },
  {
    slug: "replit",
    name: "Replit",
    tagline: "Build software collaboratively with AI",
    url: "https://replit.com",
    normalizedUrl: "replit.com",
    normalizedDomain: "replit.com",
    iconUrl: "https://www.google.com/s2/favicons?domain=replit.com&sz=128",
    xHandle: "replit",
  },
  {
    slug: "lovable",
    name: "Lovable",
    tagline: "Build apps and websites by chatting with AI",
    url: "https://lovable.dev",
    normalizedUrl: "lovable.dev",
    normalizedDomain: "lovable.dev",
    iconUrl: "https://www.google.com/s2/favicons?domain=lovable.dev&sz=128",
    xHandle: "lovable",
  },
  {
    slug: "bolt-new",
    name: "Bolt",
    tagline: "Prompt, run, edit, and deploy full-stack apps",
    url: "https://bolt.new",
    normalizedUrl: "bolt.new",
    normalizedDomain: "bolt.new",
    iconUrl: "https://www.google.com/s2/favicons?domain=bolt.new&sz=128",
    xHandle: "boltdotnew",
  },
];

function manageTokenHash(): string {
  return createHash("sha256").update(randomBytes(32)).digest("hex");
}

function battleSlug(kingSlug: string, challengerSlug: string, day: Date): string {
  const y = day.getUTCFullYear();
  const m = String(day.getUTCMonth() + 1).padStart(2, "0");
  const d = String(day.getUTCDate()).padStart(2, "0");
  return `${kingSlug}-vs-${challengerSlug}-${y}-${m}-${d}`;
}

function startOfUtcDay(d = new Date()): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

async function ensureCategory() {
  const [existing] = await db
    .select()
    .from(schema.categories)
    .where(eq(schema.categories.slug, "devtools"))
    .limit(1);
  if (existing) return existing;

  const [created] = await db
    .insert(schema.categories)
    .values({
      slug: "devtools",
      name: "Developer Tools",
      emoji: "🛠️",
      sortOrder: 3,
    })
    .returning();
  return created;
}

async function ensureRoster(categoryId: string) {
  const slugs = CROWN_ROSTER.map((p) => p.slug);
  const existing = await db
    .select()
    .from(schema.products)
    .where(inArray(schema.products.slug, slugs));

  const bySlug = new Map(existing.map((p) => [p.slug, p]));

  for (const item of CROWN_ROSTER) {
    if (bySlug.has(item.slug)) continue;
    const [created] = await db
      .insert(schema.products)
      .values({
        slug: item.slug,
        name: item.name,
        tagline: item.tagline,
        url: item.url,
        normalizedUrl: item.normalizedUrl,
        normalizedDomain: item.normalizedDomain,
        iconUrl: item.iconUrl,
        xHandle: item.xHandle,
        categoryId,
        email: `crown-seed+${item.slug}@kingof.lol`,
        manageTokenHash: manageTokenHash(),
        totalBid: 0,
        status: "approved",
      })
      .returning();
    bySlug.set(item.slug, created);
    console.log(`  created product ${item.slug}`);
  }

  // Prefer approved roster order; fall back to any approved products if needed
  const roster = CROWN_ROSTER.map((r) => bySlug.get(r.slug)!).filter(Boolean);
  if (roster.length >= 5) return roster;

  const extras = await db
    .select()
    .from(schema.products)
    .where(
      and(eq(schema.products.status, "approved"), ne(schema.products.slug, roster[0]?.slug ?? "")),
    )
    .limit(10);

  const merged = [...roster];
  for (const p of extras) {
    if (merged.some((m) => m.id === p.id)) continue;
    merged.push(p);
    if (merged.length >= 6) break;
  }
  return merged;
}

async function main() {
  console.log(`Crown seed → ${host} (${isLocal ? "local" : "REMOTE"})`);

  const category = await ensureCategory();
  const roster = await ensureRoster(category.id);
  if (roster.length < 5) {
    console.error(`Need at least 5 products; found ${roster.length}.`);
    process.exit(1);
  }

  const king = roster[0]!;
  const challenger = roster[1]!;
  const tomorrowCandidates = roster.slice(2, 7);

  const [existingKingdom] = await db
    .select()
    .from(schema.kingdoms)
    .where(eq(schema.kingdoms.slug, KINGDOM_SLUG))
    .limit(1);

  let kingdom = existingKingdom;
  if (!kingdom) {
    const [created] = await db
      .insert(schema.kingdoms)
      .values({
        slug: KINGDOM_SLUG,
        name: KINGDOM_NAME,
        description: "One crown. One fight. Every day.",
        active: true,
        currentKingProductId: king.id,
        configJson: DEFAULT_CONFIG,
      })
      .returning();
    kingdom = created;
    console.log(`  created kingdom ${KINGDOM_SLUG}`);
  } else {
    await db
      .update(schema.kingdoms)
      .set({
        currentKingProductId: king.id,
        active: true,
        configJson: DEFAULT_CONFIG,
        updatedAt: new Date(),
      })
      .where(eq(schema.kingdoms.id, kingdom.id));
    console.log(`  updated kingdom ${KINGDOM_SLUG}`);
  }

  const openReigns = await db
    .select()
    .from(schema.reigns)
    .where(and(eq(schema.reigns.kingdomId, kingdom.id), eq(schema.reigns.productId, king.id)));

  let reign = openReigns.find((r) => r.endedAt == null);
  if (!reign) {
    const [created] = await db
      .insert(schema.reigns)
      .values({
        kingdomId: kingdom.id,
        productId: king.id,
        startedAt: startOfUtcDay(),
        defenses: 0,
        battlesFought: 0,
      })
      .returning();
    reign = created;
    console.log(`  started reign for ${king.slug}`);
  }

  const dayStart = startOfUtcDay();
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  const slug = battleSlug(king.slug, challenger.slug, dayStart);

  const [existingBattle] = await db
    .select()
    .from(schema.battles)
    .where(eq(schema.battles.slug, slug))
    .limit(1);

  let battle = existingBattle;
  let battleCreated = false;
  if (!battle) {
    // Cancel any other live battles in this kingdom (one official fight)
    await db
      .update(schema.battles)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(and(eq(schema.battles.kingdomId, kingdom.id), eq(schema.battles.status, "live")));

    const [created] = await db
      .insert(schema.battles)
      .values({
        kingdomId: kingdom.id,
        slug,
        kingProductId: king.id,
        challengerProductId: challenger.id,
        reignId: reign.id,
        status: "live",
        startsAt: dayStart,
        endsAt: dayEnd,
        validKingVotes: 0,
        validChallengerVotes: 0,
        validVoteCount: 0,
        battleType: "crown",
      })
      .returning();
    battle = created;
    battleCreated = true;
    console.log(`  live battle ${slug}`);
  } else {
    console.log(`  battle already exists: ${slug}`);
  }

  const [openWindow] = await db
    .select()
    .from(schema.challengerWindows)
    .where(
      and(
        eq(schema.challengerWindows.kingdomId, kingdom.id),
        eq(schema.challengerWindows.status, "open"),
      ),
    )
    .limit(1);

  let window = openWindow;
  if (!window) {
    const closesAt = new Date(dayStart);
    closesAt.setUTCHours(18, 0, 0, 0);
    if (closesAt <= new Date()) {
      closesAt.setTime(dayEnd.getTime());
      closesAt.setUTCHours(18, 0, 0, 0);
    }

    const [created] = await db
      .insert(schema.challengerWindows)
      .values({
        kingdomId: kingdom.id,
        status: "open",
        opensAt: dayStart,
        closesAt,
      })
      .returning();
    window = created;
    console.log(`  opened challenger window`);
  }

  const existingCandidates = await db
    .select()
    .from(schema.challengerCandidates)
    .where(eq(schema.challengerCandidates.windowId, window.id));

  if (existingCandidates.length === 0) {
    for (let i = 0; i < tomorrowCandidates.length; i++) {
      const product = tomorrowCandidates[i]!;
      await db.insert(schema.challengerCandidates).values({
        windowId: window.id,
        productId: product.id,
        status: "eligible",
        supportCount: 0,
        sortOrder: i,
      });
    }
    console.log(`  seeded ${tomorrowCandidates.length} challenger candidates`);
  } else {
    console.log(`  challenger candidates already present (${existingCandidates.length})`);
  }

  if (battleCreated) {
    await db.insert(schema.competitionEvents).values({
      battleId: battle.id,
      kingdomId: kingdom.id,
      eventType: "battle_seeded",
      payloadJson: JSON.stringify({
        king: king.slug,
        challenger: challenger.slug,
        slug: battle.slug,
      }),
      publicVisible: false,
    });
  }

  console.log("Done.");
  console.log(`  Kingdom:    ${KINGDOM_NAME} (${KINGDOM_SLUG})`);
  console.log(`  King:       ${king.name}`);
  console.log(`  Challenger: ${challenger.name}`);
  console.log(`  Battle:     ${battle.slug}`);
  console.log(`  Tomorrow:   ${tomorrowCandidates.map((p) => p.name).join(", ")}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
