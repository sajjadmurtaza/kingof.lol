import type { MetadataRoute } from "next";
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, htmlLang, type SupportedLocale } from "@/i18n/config";
import { SITE_URL } from "@/lib/site-url";

const STATIC_PAGES = [
  { path: "", changeFrequency: "daily" as const, priority: 1.0 },
  { path: "/kingdoms/ai-coding", changeFrequency: "daily" as const, priority: 0.9 },
  { path: "/hall-of-kings", changeFrequency: "daily" as const, priority: 0.8 },
  { path: "/how-it-works", changeFrequency: "monthly" as const, priority: 0.5 },
  { path: "/rules", changeFrequency: "monthly" as const, priority: 0.4 },
  { path: "/submit", changeFrequency: "monthly" as const, priority: 0.6 },
] as const;

/** xhtml:link language map for a locale-free path (e.g. "" or "/rules"). */
function languageAlternates(path: string): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const locale of SUPPORTED_LOCALES) {
    languages[htmlLang(locale)] = `${SITE_URL}/${locale}${path}`;
  }
  languages["x-default"] = `${SITE_URL}/${DEFAULT_LOCALE}${path}`;
  return languages;
}

function staticEntry(
  locale: SupportedLocale,
  page: (typeof STATIC_PAGES)[number],
  lastModified: Date,
): MetadataRoute.Sitemap[number] {
  return {
    url: `${SITE_URL}/${locale}${page.path}`,
    lastModified,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
    alternates: { languages: languageAlternates(page.path) },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let productSlugs: string[] = [];

  try {
    const { getTopProducts } = await import("@/domains/leaderboard/queries");
    const products = await getTopProducts(1000);
    productSlugs = products.filter((p) => p.status === "approved").map((p) => p.slug);
  } catch {
    // DB unavailable during build
  }

  const entries: MetadataRoute.Sitemap = [];
  const now = new Date();

  for (const locale of SUPPORTED_LOCALES) {
    for (const page of STATIC_PAGES) {
      entries.push(staticEntry(locale, page, now));
    }

    for (const slug of productSlugs) {
      // Product URLs depend on DB; omit xhtml alternates (same as prior behaviour).
      entries.push({
        url: `${SITE_URL}/${locale}/product/${slug}`,
        lastModified: now,
        changeFrequency: "daily",
        priority: 0.7,
      });
    }
  }

  return entries;
}
