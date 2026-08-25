import { describe, expect, it } from "vitest";
import { LEGACY_REDIRECTS } from "./legacy-redirects";

describe("LEGACY_REDIRECTS", () => {
  const bySource = Object.fromEntries(LEGACY_REDIRECTS.map((r) => [r.source, r]));

  it("301s retired discovery routes to locale home", () => {
    for (const path of ["discover", "most-clicked", "new", "products", "by-country"] as const) {
      const rule = bySource[`/:locale/${path}`];
      expect(rule).toBeDefined();
      expect(rule.destination).toBe("/:locale");
      expect(rule.statusCode).toBe(301);
    }
  });

  it("301s categories to the AI Coding kingdom", () => {
    const rule = bySource["/:locale/categories"];
    expect(rule.destination).toBe("/:locale/kingdoms/ai-coding");
    expect(rule.statusCode).toBe(301);
  });

  it("does not redirect preserved Crown / product surfaces", () => {
    const sources = LEGACY_REDIRECTS.map((r) => r.source);
    expect(sources.some((s) => s.includes("/product/"))).toBe(false);
    expect(sources.some((s) => s.includes("how-it-works"))).toBe(false);
    expect(sources.some((s) => s.includes("rules"))).toBe(false);
    expect(sources.some((s) => s.includes("submit"))).toBe(false);
    expect(sources.some((s) => s.includes("hall-of-kings"))).toBe(false);
    // categories → kingdoms is destination only; sources must not redirect kingdoms pages
    expect(sources.some((s) => s.includes("/kingdoms"))).toBe(false);
  });

  it("keeps every rule permanent (301)", () => {
    for (const rule of LEGACY_REDIRECTS) {
      expect(rule.statusCode).toBe(301);
    }
  });
});
