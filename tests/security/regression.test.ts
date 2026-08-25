import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

describe("security regression pack", () => {
  it("does not disable right-click / DevTools as security", () => {
    const roots = ["src/app", "src/components"];
    const offenders: string[] = [];
    function walk(dir: string) {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, entry.name);
        if (entry.isDirectory()) walk(p);
        else if (/\.(tsx?|jsx?)$/.test(entry.name)) {
          const text = readFileSync(p, "utf8");
          if (
            /oncontextmenu\s*=\s*\{?\s*(?:\(\)\s*=>\s*)?false/i.test(text) ||
            /preventDefault\(\)[\s\S]{0,40}contextmenu|contextmenu[\s\S]{0,40}preventDefault/i.test(
              text,
            ) ||
            /disable(d)?\s*(right-?click|developer tools|devtools)/i.test(text)
          ) {
            offenders.push(p);
          }
        }
      }
    }
    for (const r of roots) walk(join(process.cwd(), r));
    expect(offenders).toEqual([]);
  });

  it("keeps ADMIN_API_TOKEN and VISITOR_COOKIE_SECRET server-only (not NEXT_PUBLIC_)", () => {
    const example = readFileSync(join(process.cwd(), ".env.example"), "utf8");
    expect(example).toMatch(/VISITOR_COOKIE_SECRET=/);
    expect(example).not.toMatch(/NEXT_PUBLIC_VISITOR_COOKIE_SECRET/);
    expect(example).not.toMatch(/NEXT_PUBLIC_ADMIN_API_TOKEN/);
  });
});
