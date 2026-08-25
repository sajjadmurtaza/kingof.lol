import type { getDb } from "@/db";
import { eq } from "drizzle-orm";

type Db = ReturnType<typeof getDb>;

export type SafetyCheckResult = {
  status: "clear" | "flagged" | "error";
  reason?: string;
};

export interface SafetyProvider {
  readonly name: string;
  checkUrl(url: string): Promise<SafetyCheckResult>;
}

export function createMockSafetyProvider(options?: { flagDomains?: string[] }): SafetyProvider {
  const flagDomains = new Set(options?.flagDomains ?? []);
  return {
    name: "mock",
    async checkUrl(url) {
      try {
        const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
        if (flagDomains.has(host)) {
          return { status: "flagged", reason: "mock_flagged" };
        }
        return { status: "clear" };
      } catch {
        return { status: "error", reason: "invalid_url" };
      }
    },
  };
}

/** In-memory report store for V1 until product_reports table is migrated everywhere. */
const memoryReports: Array<{
  productId: string;
  reason: string;
  visitorId: string;
  createdAt: Date;
  outcome: "queued";
}> = [];

export const REPORT_REASONS = [
  "spam",
  "malware",
  "impersonation",
  "inappropriate",
  "other",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export async function reportProduct(input: {
  db: Db;
  productId: string;
  reason: string;
  visitorId: string;
  now?: Date;
}): Promise<{ status: "accepted" } | { status: "rejected"; reason: string }> {
  if (!REPORT_REASONS.includes(input.reason as ReportReason)) {
    return { status: "rejected", reason: "invalid_reason" };
  }

  // Ensure product exists via products table if available
  try {
    const { products } = await import("@/db/schema");
    const [row] = await input.db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, input.productId))
      .limit(1);
    if (!row) {
      return { status: "rejected", reason: "product_not_found" };
    }
  } catch {
    return { status: "rejected", reason: "product_not_found" };
  }

  memoryReports.push({
    productId: input.productId,
    reason: input.reason,
    visitorId: input.visitorId,
    createdAt: input.now ?? new Date(),
    outcome: "queued",
  });

  return { status: "accepted" };
}

export function listMemoryReportsForTests() {
  return memoryReports;
}

export function clearMemoryReportsForTests() {
  memoryReports.length = 0;
}
