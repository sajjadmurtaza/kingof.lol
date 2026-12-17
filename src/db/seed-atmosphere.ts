/**
 * Seed 12 indie (non–big-tech) products with unique ages, bids, and click times
 * so production looks lived-in for testing.
 *
 * NEVER use db:seed:demo on production (that inserts famous brands).
 *
 * Usage:
 *   npm run db:seed:atmosphere
 *   CONFIRM_ATMOSPHERE_SEED=1 DATABASE_URL="postgresql://..." npm run db:seed:atmosphere
 */
import { createHash, randomBytes } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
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
if (!isLocal && process.env.CONFIRM_ATMOSPHERE_SEED !== "1") {
  console.error(
    `Refusing to seed against non-local DB (${host}).\n` +
      `Re-run with CONFIRM_ATMOSPHERE_SEED=1 if you intend to write production.`,
  );
  process.exit(1);
}

const db = drizzle({ connection: DATABASE_URL, schema });

const minutesAgo = (m: number) => new Date(Date.now() - m * 60 * 1000);

type AtmosphereProduct = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  url: string;
  /** Must match production category slugs */
  categorySlug: string;
  /** Bid total in cents — all different */
  totalBid: number;
  /** Listed this many minutes ago — irregular on purpose */
  listedMinutesAgo: number;
  /** Click rows — all different counts */
  clickCount: number;
};

/**
 * Indie / early-stage tools only.
 * No FAANG, no Stripe/OpenAI/Notion/Figma/Vercel-scale brands.
 */
const ATMOSPHERE: AtmosphereProduct[] = [
  {
    slug: "dub-co",
    name: "Dub.co",
    tagline: "Open-source link management for marketers",
    description: "Short links, QR codes, and click analytics with a clean dashboard.",
    url: "https://dub.co",
    categorySlug: "marketing",
    totalBid: 2700,
    listedMinutesAgo: 187,
    clickCount: 41,
  },
  {
    slug: "screen-studio",
    name: "Screen Studio",
    tagline: "Polished screen recordings without the edit hell",
    description: "Auto-zoom, smooth cursor, and export-ready product videos.",
    url: "https://screen.studio",
    categorySlug: "design",
    totalBid: 4800,
    listedMinutesAgo: 943,
    clickCount: 67,
  },
  {
    slug: "tella",
    name: "Tella",
    tagline: "Record demos that actually convert",
    description: "Browser recording with teleprompter and instant share links.",
    url: "https://www.tella.tv",
    categorySlug: "marketing",
    totalBid: 1900,
    listedMinutesAgo: 2145,
    clickCount: 22,
  },
  {
    slug: "helicone",
    name: "Helicone",
    tagline: "LLM observability without the lock-in",
    description: "Log, cache, and monitor AI requests from your existing stack.",
    url: "https://www.helicone.ai",
    categorySlug: "ai",
    totalBid: 3600,
    listedMinutesAgo: 3122,
    clickCount: 53,
  },
  {
    slug: "langfuse",
    name: "Langfuse",
    tagline: "Open-source LLM engineering",
    description: "Traces, evals, and prompt management for production AI apps.",
    url: "https://langfuse.com",
    categorySlug: "ai",
    totalBid: 2300,
    listedMinutesAgo: 4417,
    clickCount: 35,
  },
  {
    slug: "folk",
    name: "Folk",
    tagline: "A CRM that feels like a spreadsheet",
    description: "Lightweight relationship CRM for founders and small teams.",
    url: "https://www.folk.app",
    categorySlug: "saas",
    totalBid: 5100,
    listedMinutesAgo: 528,
    clickCount: 78,
  },
  {
    slug: "plain",
    name: "Plain",
    tagline: "Support inbox built for B2B product teams",
    description: "Linear-inspired customer support without the enterprise bloat.",
    url: "https://www.plain.com",
    categorySlug: "saas",
    totalBid: 4200,
    listedMinutesAgo: 5791,
    clickCount: 29,
  },
  {
    slug: "capacities",
    name: "Capacities",
    tagline: "Object-based notes for networked thinking",
    description: "A studio for your mind — connect ideas without folder chaos.",
    url: "https://capacities.io",
    categorySlug: "productivity",
    totalBid: 1500,
    listedMinutesAgo: 3266,
    clickCount: 14,
  },
  {
    slug: "papermark",
    name: "Papermark",
    tagline: "Open-source DocSend alternative",
    description: "Share pitch decks and docs with page-level analytics.",
    url: "https://www.papermark.io",
    categorySlug: "saas",
    totalBid: 3100,
    listedMinutesAgo: 891,
    clickCount: 58,
  },
  {
    slug: "wispr-flow",
    name: "Wispr Flow",
    tagline: "Voice dictation that keeps up with you",
    description: "Speak into any app — Flow turns it into clean written text.",
    url: "https://wisprflow.ai",
    categorySlug: "ai",
    totalBid: 2900,
    listedMinutesAgo: 1388,
    clickCount: 64,
  },
  {
    slug: "formbricks",
    name: "Formbricks",
    tagline: "Open-source experience management",
    description: "In-product surveys and feedback that developers can self-host.",
    url: "https://formbricks.com",
    categorySlug: "marketing",
    totalBid: 2100,
    listedMinutesAgo: 6634,
    clickCount: 17,
  },
  {
    slug: "trigger-dev",
    name: "Trigger.dev",
    tagline: "Background jobs for TypeScript apps",
    description: "Long-running workflows, retries, and observability in your code.",
    url: "https://trigger.dev",
    categorySlug: "devtools",
    totalBid: 3400,
    listedMinutesAgo: 2299,
    clickCount: 46,
  },
];

const COUNTRIES = [
  "US",
  "DE",
  "GB",
  "FR",
  "NL",
  "CA",
  "AU",
  "JP",
  "KR",
  "IN",
  "BR",
  "SG",
  "ES",
  "SE",
];
const USER_AGENTS = [
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:127.0) Gecko/20100101 Firefox/127.0",
];

function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

function domainFromUrl(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "");
}

function faviconFor(url: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domainFromUrl(url))}&sz=128`;
}

/** Unique click timestamps, spread over the last ~6 days, biased recent. */
function uniqueClickTimes(count: number, listedAt: Date): Date[] {
  const now = Date.now();
  const earliest = Math.max(listedAt.getTime(), now - 6.2 * 24 * 60 * 60 * 1000);
  const span = Math.max(120_000, now - earliest - 60_000);
  const used = new Set<number>();
  const times: Date[] = [];

  for (let i = 0; i < count; i++) {
    let ms = Math.floor(earliest + span * (1 - Math.random() ** 1.55) + i * 1733 + (i % 7) * 419);
    // Guarantee uniqueness down to the second
    while (used.has(ms)) ms += 1000 + (i % 5);
    used.add(ms);
    times.push(new Date(ms));
  }

  return times.sort((a, b) => a.getTime() - b.getTime());
}

function assertAtmosphereIntegrity() {
  const slugs = new Set(ATMOSPHERE.map((p) => p.slug));
  const bids = new Set(ATMOSPHERE.map((p) => p.totalBid));
  const ages = new Set(ATMOSPHERE.map((p) => p.listedMinutesAgo));
  const clicks = new Set(ATMOSPHERE.map((p) => p.clickCount));

  if (slugs.size !== ATMOSPHERE.length) throw new Error("Duplicate atmosphere slugs");
  if (bids.size !== ATMOSPHERE.length) throw new Error("Duplicate atmosphere bids");
  if (ages.size !== ATMOSPHERE.length) throw new Error("Duplicate listedMinutesAgo values");
  if (clicks.size !== ATMOSPHERE.length) throw new Error("Duplicate clickCount values");

  const banned =
    /stripe|openai|chatgpt|google|microsoft|meta|amazon|apple|notion|figma|vercel|shopify|github|linkedin|twitter|facebook|netflix|uber|airbnb|salesforce|hubspot|atlassian|slack|zoom|dropbox|adobe|oracle|ibm|nvidia|intel|samsung/i;
  for (const p of ATMOSPHERE) {
    if (banned.test(p.name) || banned.test(p.url)) {
      throw new Error(`Banned big-company product in atmosphere list: ${p.name}`);
    }
  }
}

async function main() {
  assertAtmosphereIntegrity();

  console.log(`Seeding atmosphere products → ${host}${isLocal ? " (local)" : " (PRODUCTION)"}`);
  console.log("Mode: indie-only (no demo / no big-tech brands)\n");

  const categories = await db.select().from(schema.categories);
  const catBySlug = new Map(categories.map((c) => [c.slug, c.id]));

  for (const needed of new Set(ATMOSPHERE.map((p) => p.categorySlug))) {
    if (!catBySlug.has(needed)) {
      console.error(`Missing category "${needed}". Run: npm run db:seed`);
      process.exit(1);
    }
  }

  // Remove previous atmosphere rows that we renamed away (Attio/Granola/Loops etc.)
  const retiredSlugs = ["attio", "granola", "loops", "dub-co-old"];
  const retired = await db
    .select({ id: schema.products.id, slug: schema.products.slug })
    .from(schema.products)
    .where(inArray(schema.products.slug, retiredSlugs));
  if (retired.length > 0) {
    const ids = retired.map((r) => r.id);
    await db.delete(schema.clicks).where(inArray(schema.clicks.productId, ids));
    await db.delete(schema.bids).where(inArray(schema.bids.productId, ids));
    await db.delete(schema.products).where(inArray(schema.products.id, ids));
    console.log(`  − removed retired atmosphere: ${retired.map((r) => r.slug).join(", ")}`);
  }

  let created = 0;
  let updated = 0;

  for (const p of ATMOSPHERE) {
    const categoryId = catBySlug.get(p.categorySlug)!;
    const domain = domainFromUrl(p.url);
    // Add a few irregular seconds so createdAt isn't on a round minute
    const listedAt = new Date(
      minutesAgo(p.listedMinutesAgo).getTime() - ((p.slug.length * 17) % 47) * 1000,
    );
    const manageTokenHash = hashToken(randomBytes(32).toString("hex"));

    const [existing] = await db
      .select({ id: schema.products.id })
      .from(schema.products)
      .where(eq(schema.products.slug, p.slug))
      .limit(1);

    let productId: string;

    if (existing) {
      await db
        .update(schema.products)
        .set({
          name: p.name,
          tagline: p.tagline,
          description: p.description,
          url: p.url,
          normalizedUrl: domain,
          normalizedDomain: domain,
          iconUrl: faviconFor(p.url),
          categoryId,
          totalBid: p.totalBid,
          status: "approved",
          createdAt: listedAt,
          updatedAt: listedAt,
        })
        .where(eq(schema.products.id, existing.id));
      productId = existing.id;
      updated += 1;
      console.log(
        `  ↻ ${p.name}  $${(p.totalBid / 100).toFixed(0)}  ·  ${p.clickCount} clicks  ·  ${p.listedMinutesAgo}m ago  ·  ${listedAt.toISOString()}`,
      );
    } else {
      const [inserted] = await db
        .insert(schema.products)
        .values({
          slug: p.slug,
          name: p.name,
          tagline: p.tagline,
          description: p.description,
          url: p.url,
          normalizedUrl: domain,
          normalizedDomain: domain,
          iconUrl: faviconFor(p.url),
          categoryId,
          email: `atmosphere+${p.slug}@kingof.lol`,
          manageTokenHash,
          totalBid: p.totalBid,
          status: "approved",
          createdAt: listedAt,
          updatedAt: listedAt,
        })
        .returning({ id: schema.products.id });
      productId = inserted!.id;
      created += 1;
      console.log(
        `  + ${p.name}  $${(p.totalBid / 100).toFixed(0)}  ·  ${p.clickCount} clicks  ·  ${p.listedMinutesAgo}m ago  ·  ${listedAt.toISOString()}`,
      );
    }

    await db.delete(schema.bids).where(eq(schema.bids.productId, productId));
    if (p.totalBid > 0) {
      // Bid time slightly after listing.
      // Raw SQL: production bids table has no bid_credit_cents / promo_code_id yet.
      const bidAt = new Date(listedAt.getTime() + (11 + (p.clickCount % 19)) * 60 * 1000);
      await db.execute(sql`
        INSERT INTO bids (product_id, amount, status, stripe_session, created_at)
        VALUES (${productId}, ${p.totalBid}, 'confirmed', ${`atmosphere_${p.slug}`}, ${bidAt})
      `);
    }

    await db.delete(schema.clicks).where(eq(schema.clicks.productId, productId));
    const clickTimes = uniqueClickTimes(p.clickCount, listedAt);
    if (clickTimes.length > 0) {
      for (let i = 0; i < clickTimes.length; i++) {
        const createdAt = clickTimes[i]!;
        await db.execute(sql`
          INSERT INTO clicks (product_id, ip_hash, user_agent, country_code, created_at)
          VALUES (
            ${productId},
            ${hashToken(`atmosphere-${p.slug}-${i}-${createdAt.getTime()}`)},
            ${USER_AGENTS[i % USER_AGENTS.length]!},
            ${COUNTRIES[(i * 3) % COUNTRIES.length]!},
            ${createdAt}
          )
        `);
      }
    }
  }

  const atmosphereSlugs = ATMOSPHERE.map((p) => p.slug);
  const atmosphereProducts = await db
    .select({ id: schema.products.id })
    .from(schema.products)
    .where(inArray(schema.products.slug, atmosphereSlugs));

  console.log(
    `\n✓ Atmosphere seed complete — ${created} created, ${updated} updated (${atmosphereProducts.length} total).`,
  );
  console.log("  Unique bids, ages, and click counts — no big-tech demo brands.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Atmosphere seed failed:", err);
  process.exit(1);
});
