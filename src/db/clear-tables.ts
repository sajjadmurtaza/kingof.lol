/** Product-related tables wiped by db:clear — keep in sync with schema.ts. */
export const PRODUCT_CLEAR_TABLES = [
  // Crown battle (dependents first)
  "admin_audits",
  "competition_events",
  "social_callouts",
  "product_verifications",
  "challenger_supports",
  "challenger_candidates",
  "challenger_windows",
  "votes",
  "battles",
  "reigns",
  "kingdoms",
  // Bid-era
  "promo_redemptions",
  "bids",
  "clicks",
  "random_picks",
  "sponsors",
  "ranking_snapshots",
  "hidden_gem_picks",
  "free_listing_claims",
  "products",
] as const;
