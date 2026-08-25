import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const productStatusEnum = pgEnum("product_status", ["pending", "approved", "disabled"]);

export const promoCodeTypeEnum = pgEnum("promo_code_type", ["bid_multiplier"]);

export const categories = pgTable("categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  emoji: text("emoji").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    tagline: text("tagline").notNull(),
    url: text("url").notNull(),
    normalizedUrl: text("normalized_url").notNull(),
    normalizedDomain: text("normalized_domain").notNull(),
    iconUrl: text("icon_url"),
    ogImageUrl: text("og_image_url"),
    description: text("description"),
    xHandle: text("x_handle"),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id),
    email: text("email").notNull(),
    manageTokenHash: text("manage_token_hash").notNull(),
    totalBid: integer("total_bid").notNull().default(0),
    status: productStatusEnum("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("products_normalized_url_idx").on(table.normalizedUrl),
    index("products_normalized_domain_idx").on(table.normalizedDomain),
    index("products_status_total_bid_idx").on(table.status, table.totalBid),
  ],
);

export const promoCodes = pgTable("promo_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  type: promoCodeTypeEnum("type").notNull(),
  /** Basis points multiplier — 200 = 2.00× bid credit. */
  multiplier: integer("multiplier").notNull(),
  maxRedemptions: integer("max_redemptions"),
  redeemedCount: integer("redeemed_count").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const bids = pgTable(
  "bids",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    amount: integer("amount").notNull(),
    bidCreditCents: integer("bid_credit_cents"),
    promoCodeId: uuid("promo_code_id").references(() => promoCodes.id),
    status: text("status").notNull().default("pending"),
    stripeSession: text("stripe_session"),
    stripeEventId: text("stripe_event_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("bids_product_id_status_idx").on(table.productId, table.status)],
);

export const promoRedemptions = pgTable(
  "promo_redemptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    promoCodeId: uuid("promo_code_id")
      .notNull()
      .references(() => promoCodes.id),
    email: text("email").notNull(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    bidId: uuid("bid_id")
      .notNull()
      .references(() => bids.id),
    amountPaidCents: integer("amount_paid_cents").notNull(),
    bidCreditCents: integer("bid_credit_cents").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("promo_redemptions_code_email_idx").on(table.promoCodeId, table.email)],
);

export const clicks = pgTable(
  "clicks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    ipHash: text("ip_hash").notNull(),
    userAgent: text("user_agent"),
    countryCode: text("country_code"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("clicks_product_id_created_at_idx").on(table.productId, table.createdAt),
    index("clicks_country_code_created_at_idx").on(table.countryCode, table.createdAt),
  ],
);

export const randomPicks = pgTable("random_picks", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id),
  categoryId: uuid("category_id").references(() => categories.id),
  pickedAt: timestamp("picked_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const sponsors = pgTable("sponsors", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  amount: integer("amount").notNull(),
  stripeSession: text("stripe_session"),
});

export const rankingSnapshots = pgTable(
  "ranking_snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    overallRank: integer("overall_rank").notNull(),
    categoryRank: integer("category_rank").notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ranking_snapshots_product_id_recorded_at_idx").on(table.productId, table.recordedAt),
  ],
);

export const hiddenGemPicks = pgTable("hidden_gem_picks", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id),
  pickedAt: timestamp("picked_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const webhookEvents = pgTable("webhook_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  stripeEventId: text("stripe_event_id").notNull().unique(),
  eventType: text("event_type").notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }).notNull().defaultNow(),
});

export const metadataCache = pgTable("metadata_cache", {
  normalizedDomain: text("normalized_domain").primaryKey(),
  payload: text("payload").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});

export const freeListingClaims = pgTable(
  "free_listing_claims",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ipHash: text("ip_hash").notNull(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("free_listing_claims_ip_hash_idx").on(table.ipHash)],
);

// --- Relations ---

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  bids: many(bids),
  clicks: many(clicks),
  rankingSnapshots: many(rankingSnapshots),
  hiddenGemPicks: many(hiddenGemPicks),
  freeListingClaim: one(freeListingClaims, {
    fields: [products.id],
    references: [freeListingClaims.productId],
  }),
}));

export const freeListingClaimsRelations = relations(freeListingClaims, ({ one }) => ({
  product: one(products, {
    fields: [freeListingClaims.productId],
    references: [products.id],
  }),
}));

export const bidsRelations = relations(bids, ({ one }) => ({
  product: one(products, {
    fields: [bids.productId],
    references: [products.id],
  }),
}));

export const clicksRelations = relations(clicks, ({ one }) => ({
  product: one(products, {
    fields: [clicks.productId],
    references: [products.id],
  }),
}));

export const randomPicksRelations = relations(randomPicks, ({ one }) => ({
  product: one(products, {
    fields: [randomPicks.productId],
    references: [products.id],
  }),
  category: one(categories, {
    fields: [randomPicks.categoryId],
    references: [categories.id],
  }),
}));

export const sponsorsRelations = relations(sponsors, ({ one }) => ({
  product: one(products, {
    fields: [sponsors.productId],
    references: [products.id],
  }),
}));

export const rankingSnapshotsRelations = relations(rankingSnapshots, ({ one }) => ({
  product: one(products, {
    fields: [rankingSnapshots.productId],
    references: [products.id],
  }),
}));

export const hiddenGemPicksRelations = relations(hiddenGemPicks, ({ one }) => ({
  product: one(products, {
    fields: [hiddenGemPicks.productId],
    references: [products.id],
  }),
}));

// --- Crown Battle ---

export const battleStatusEnum = pgEnum("battle_status", [
  "draft",
  "awaiting_product_verification",
  "awaiting_callout",
  "callout_verification_pending",
  "scheduled",
  "live",
  "completed",
  "cancelled",
  "disputed",
  "invalidated",
]);

export const voteRiskStatusEnum = pgEnum("vote_risk_status", [
  "valid",
  "suspicious",
  "rejected",
  "invalid",
]);

export const reignEndingReasonEnum = pgEnum("reign_ending_reason", [
  "dethroned",
  "abdicated",
  "invalidated",
  "admin",
]);

export const challengerWindowStatusEnum = pgEnum("challenger_window_status", [
  "open",
  "closed",
  "selecting",
  "completed",
]);

export const challengerCandidateStatusEnum = pgEnum("challenger_candidate_status", [
  "eligible",
  "selected",
  "awaiting_verification",
  "awaiting_callout",
  "activated",
  "expired",
  "skipped",
]);

export const verificationStatusEnum = pgEnum("verification_status", [
  "pending",
  "verified",
  "rejected",
  "expired",
]);

export const calloutVerificationStatusEnum = pgEnum("callout_verification_status", [
  "pending",
  "verified",
  "rejected",
  "expired",
  "manual_verified",
]);

export const kingdoms = pgTable("kingdoms", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  active: boolean("active").notNull().default(true),
  currentKingProductId: uuid("current_king_product_id").references(() => products.id),
  /** JSON: timezone, resultVisibility, daily windows, etc. */
  configJson: text("config_json").notNull().default("{}"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reigns = pgTable(
  "reigns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kingdomId: uuid("kingdom_id")
      .notNull()
      .references(() => kingdoms.id),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    defenses: integer("defenses").notNull().default(0),
    battlesFought: integer("battles_fought").notNull().default(0),
    endingReason: reignEndingReasonEnum("ending_reason"),
    previousReignId: uuid("previous_reign_id"),
    successorReignId: uuid("successor_reign_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("reigns_kingdom_id_started_at_idx").on(table.kingdomId, table.startedAt),
    index("reigns_product_id_idx").on(table.productId),
  ],
);

export const battles = pgTable(
  "battles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kingdomId: uuid("kingdom_id")
      .notNull()
      .references(() => kingdoms.id),
    slug: text("slug").notNull().unique(),
    kingProductId: uuid("king_product_id")
      .notNull()
      .references(() => products.id),
    challengerProductId: uuid("challenger_product_id")
      .notNull()
      .references(() => products.id),
    reignId: uuid("reign_id").references(() => reigns.id),
    status: battleStatusEnum("status").notNull().default("draft"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    finalizedAt: timestamp("finalized_at", { withTimezone: true }),
    winnerProductId: uuid("winner_product_id").references(() => products.id),
    loserProductId: uuid("loser_product_id").references(() => products.id),
    /** Denormalized: only risk_status = valid */
    validKingVotes: integer("valid_king_votes").notNull().default(0),
    validChallengerVotes: integer("valid_challenger_votes").notNull().default(0),
    validVoteCount: integer("valid_vote_count").notNull().default(0),
    battleType: text("battle_type").notNull().default("crown"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("battles_kingdom_id_status_idx").on(table.kingdomId, table.status),
    index("battles_status_ends_at_idx").on(table.status, table.endsAt),
  ],
);

export const votes = pgTable(
  "votes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    battleId: uuid("battle_id")
      .notNull()
      .references(() => battles.id),
    selectedProductId: uuid("selected_product_id")
      .notNull()
      .references(() => products.id),
    anonymousVisitorId: text("anonymous_visitor_id").notNull(),
    riskStatus: voteRiskStatusEnum("risk_status").notNull().default("valid"),
    networkHash: text("network_hash"),
    userAgentHash: text("user_agent_hash"),
    metadataJson: text("metadata_json"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("votes_battle_visitor_uidx").on(table.battleId, table.anonymousVisitorId),
    index("votes_battle_id_risk_status_idx").on(table.battleId, table.riskStatus),
  ],
);

export const challengerWindows = pgTable(
  "challenger_windows",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kingdomId: uuid("kingdom_id")
      .notNull()
      .references(() => kingdoms.id),
    /** Battle this window feeds (tomorrow's fight), nullable until linked */
    targetBattleId: uuid("target_battle_id").references(() => battles.id),
    status: challengerWindowStatusEnum("status").notNull().default("open"),
    opensAt: timestamp("opens_at", { withTimezone: true }).notNull(),
    closesAt: timestamp("closes_at", { withTimezone: true }).notNull(),
    selectedProductId: uuid("selected_product_id").references(() => products.id),
    activationDeadlineAt: timestamp("activation_deadline_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("challenger_windows_kingdom_id_status_idx").on(table.kingdomId, table.status)],
);

export const challengerCandidates = pgTable(
  "challenger_candidates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    windowId: uuid("window_id")
      .notNull()
      .references(() => challengerWindows.id),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    status: challengerCandidateStatusEnum("status").notNull().default("eligible"),
    supportCount: integer("support_count").notNull().default(0),
    sortOrder: integer("sort_order").notNull().default(0),
    selectedAt: timestamp("selected_at", { withTimezone: true }),
    expiredAt: timestamp("expired_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("challenger_candidates_window_product_uidx").on(table.windowId, table.productId),
    index("challenger_candidates_window_id_support_idx").on(table.windowId, table.supportCount),
  ],
);

export const challengerSupports = pgTable(
  "challenger_supports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    windowId: uuid("window_id")
      .notNull()
      .references(() => challengerWindows.id),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    anonymousVisitorId: text("anonymous_visitor_id").notNull(),
    status: text("status").notNull().default("accepted"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("challenger_supports_window_visitor_uidx").on(
      table.windowId,
      table.anonymousVisitorId,
    ),
    index("challenger_supports_window_product_idx").on(table.windowId, table.productId),
  ],
);

export const productVerifications = pgTable(
  "product_verifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    method: text("method").notNull(),
    status: verificationStatusEnum("status").notNull().default("pending"),
    /** SHA-256 of the plaintext verification token (never store plaintext). */
    tokenHash: text("token_hash"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    evidenceJson: text("evidence_json"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("product_verifications_product_id_status_idx").on(table.productId, table.status),
  ],
);

export const socialCallouts = pgTable(
  "social_callouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    battleId: uuid("battle_id").references(() => battles.id),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    provider: text("provider").notNull().default("x"),
    /** Opaque verification token embedded in the Callout URL */
    verificationToken: text("verification_token").notNull().unique(),
    externalPostId: text("external_post_id"),
    externalUrl: text("external_url"),
    verificationStatus: calloutVerificationStatusEnum("verification_status")
      .notNull()
      .default("pending"),
    metricsJson: text("metrics_json"),
    generatedText: text("generated_text"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("social_callouts_battle_id_idx").on(table.battleId),
    index("social_callouts_product_id_idx").on(table.productId),
  ],
);

export const competitionEvents = pgTable(
  "competition_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    battleId: uuid("battle_id").references(() => battles.id),
    kingdomId: uuid("kingdom_id").references(() => kingdoms.id),
    eventType: text("event_type").notNull(),
    payloadJson: text("payload_json").notNull().default("{}"),
    publicVisible: boolean("public_visible").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("competition_events_battle_id_idx").on(table.battleId),
    index("competition_events_kingdom_id_created_at_idx").on(table.kingdomId, table.createdAt),
  ],
);

export const adminAudits = pgTable(
  "admin_audits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actor: text("actor").notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    beforeJson: text("before_json"),
    afterJson: text("after_json"),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("admin_audits_entity_created_at_idx").on(table.entityType, table.createdAt)],
);

export const kingdomsRelations = relations(kingdoms, ({ one, many }) => ({
  currentKing: one(products, {
    fields: [kingdoms.currentKingProductId],
    references: [products.id],
  }),
  reigns: many(reigns),
  battles: many(battles),
}));

export const reignsRelations = relations(reigns, ({ one }) => ({
  kingdom: one(kingdoms, {
    fields: [reigns.kingdomId],
    references: [kingdoms.id],
  }),
  product: one(products, {
    fields: [reigns.productId],
    references: [products.id],
  }),
}));

export const battlesRelations = relations(battles, ({ one, many }) => ({
  kingdom: one(kingdoms, {
    fields: [battles.kingdomId],
    references: [kingdoms.id],
  }),
  king: one(products, {
    fields: [battles.kingProductId],
    references: [products.id],
    relationName: "battleKing",
  }),
  challenger: one(products, {
    fields: [battles.challengerProductId],
    references: [products.id],
    relationName: "battleChallenger",
  }),
  reign: one(reigns, {
    fields: [battles.reignId],
    references: [reigns.id],
  }),
  votes: many(votes),
}));

export const votesRelations = relations(votes, ({ one }) => ({
  battle: one(battles, {
    fields: [votes.battleId],
    references: [battles.id],
  }),
  selectedProduct: one(products, {
    fields: [votes.selectedProductId],
    references: [products.id],
  }),
}));

export const challengerWindowsRelations = relations(challengerWindows, ({ one, many }) => ({
  kingdom: one(kingdoms, {
    fields: [challengerWindows.kingdomId],
    references: [kingdoms.id],
  }),
  candidates: many(challengerCandidates),
  supports: many(challengerSupports),
}));

export const challengerCandidatesRelations = relations(challengerCandidates, ({ one }) => ({
  window: one(challengerWindows, {
    fields: [challengerCandidates.windowId],
    references: [challengerWindows.id],
  }),
  product: one(products, {
    fields: [challengerCandidates.productId],
    references: [products.id],
  }),
}));

export const challengerSupportsRelations = relations(challengerSupports, ({ one }) => ({
  window: one(challengerWindows, {
    fields: [challengerSupports.windowId],
    references: [challengerWindows.id],
  }),
  product: one(products, {
    fields: [challengerSupports.productId],
    references: [products.id],
  }),
}));
