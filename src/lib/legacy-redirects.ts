/**
 * Permanent redirects from retired bid/discovery routes to Crown Battle surfaces.
 * Uses statusCode 301 (classic permanent SEO redirect).
 */
export const LEGACY_REDIRECTS = [
  {
    source: "/:locale/discover",
    destination: "/:locale",
    statusCode: 301 as const,
  },
  {
    source: "/:locale/most-clicked",
    destination: "/:locale",
    statusCode: 301 as const,
  },
  {
    source: "/:locale/categories",
    destination: "/:locale/kingdoms/ai-coding",
    statusCode: 301 as const,
  },
  {
    source: "/:locale/new",
    destination: "/:locale",
    statusCode: 301 as const,
  },
  {
    source: "/:locale/products",
    destination: "/:locale",
    statusCode: 301 as const,
  },
  {
    source: "/:locale/by-country",
    destination: "/:locale",
    statusCode: 301 as const,
  },
];
