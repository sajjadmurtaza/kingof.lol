import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/domains/leaderboard/queries", () => ({
  getTopProducts: vi.fn(async () => [
    { slug: "cursor", status: "approved" },
    { slug: "draft", status: "pending" },
  ]),
  getAllCategories: vi.fn(async () => [{ slug: "ai" }]),
}));

describe("sitemap (Crown routes)", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("lists Crown surfaces and product pages, not redirected bid routes", async () => {
    const { default: sitemap } = await import("@/app/sitemap");
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls.some((u) => u.endsWith("/en"))).toBe(true);
    expect(urls.some((u) => u.includes("/en/kingdoms/ai-coding"))).toBe(true);
    expect(urls.some((u) => u.includes("/en/hall-of-kings"))).toBe(true);
    expect(urls.some((u) => u.includes("/en/how-it-works"))).toBe(true);
    expect(urls.some((u) => u.includes("/en/rules"))).toBe(true);
    expect(urls.some((u) => u.includes("/en/submit"))).toBe(true);
    expect(urls.some((u) => u.includes("/en/product/cursor"))).toBe(true);

    expect(urls.some((u) => /\/en\/categories$/.test(u))).toBe(false);
    expect(urls.some((u) => /\/en\/discover$/.test(u))).toBe(false);
    expect(urls.some((u) => /\/en\/most-clicked$/.test(u))).toBe(false);
    expect(urls.some((u) => /\/en\/by-country$/.test(u))).toBe(false);
    expect(urls.some((u) => /\/en\/products$/.test(u))).toBe(false);
    expect(urls.some((u) => /\/en\/new$/.test(u))).toBe(false);
    expect(urls.some((u) => /\/en\/ai$/.test(u))).toBe(false);
    expect(urls.some((u) => u.includes("/en/product/draft"))).toBe(false);
  });

  it("adds xhtml language alternates on static pages (zh-Hans key, /zh URL)", async () => {
    const { default: sitemap } = await import("@/app/sitemap");
    const entries = await sitemap();
    const home = entries.find((e) => e.url.endsWith("/en"));
    const languages = home?.alternates?.languages;

    expect(languages).toBeDefined();
    expect(languages?.["x-default"]).toMatch(/\/en$/);
    expect(languages?.en).toMatch(/\/en$/);
    expect(languages?.["zh-Hans"]).toMatch(/\/zh$/);
    expect(languages?.zh).toBeUndefined();

    const product = entries.find((e) => e.url.includes("/en/product/cursor"));
    expect(product?.alternates?.languages?.["zh-Hans"]).toMatch(/\/zh\/product\/cursor$/);
    expect(product?.alternates?.languages?.["x-default"]).toMatch(/\/en\/product\/cursor$/);
  });
});
