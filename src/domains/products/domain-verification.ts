import { createHash, randomBytes } from "node:crypto";
import { promises as dns } from "node:dns";
import { and, desc, eq } from "drizzle-orm";
import type { getDb } from "@/db";
import { productVerifications, products } from "@/db/schema";

type Db = ReturnType<typeof getDb>;

export type VerificationMethod = "dns_txt" | "meta_tag" | "well_known";

export const VERIFICATION_TTL_MS = 1000 * 60 * 60 * 24; // 24h

export type IssueDomainVerificationResult =
  | {
      status: "issued";
      verificationId: string;
      method: VerificationMethod;
      token: string;
      expiresAt: Date;
      instructions: {
        dnsTxtHost: string;
        dnsTxtValue: string;
        metaTag: string;
        wellKnownPath: string;
        wellKnownBody: string;
      };
    }
  | { status: "rejected"; reason: string };

export type CheckDomainVerificationResult =
  | { status: "verified"; method: VerificationMethod; verifiedAt: Date }
  | { status: "pending"; reason: string }
  | { status: "rejected"; reason: string };

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function buildDomainVerificationToken(): string {
  return `ko_verify_${randomBytes(24).toString("base64url")}`;
}

export type DnsTxtResolver = (hostname: string) => Promise<string[][]>;
export type HttpGet = (url: string) => Promise<{ ok: boolean; text: string }>;

/**
 * Issue a new pending domain ownership verification for a product.
 */
export async function issueDomainVerification(input: {
  db: Db;
  productId: string;
  method?: VerificationMethod;
  now?: Date;
}): Promise<IssueDomainVerificationResult> {
  const now = input.now ?? new Date();
  const method = input.method ?? "dns_txt";

  const [product] = await input.db
    .select({
      id: products.id,
      normalizedDomain: products.normalizedDomain,
    })
    .from(products)
    .where(eq(products.id, input.productId))
    .limit(1);

  if (!product) {
    return { status: "rejected", reason: "product_not_found" };
  }

  const token = buildDomainVerificationToken();
  const expiresAt = new Date(now.getTime() + VERIFICATION_TTL_MS);
  const inserted = await input.db
    .insert(productVerifications)
    .values({
      productId: product.id,
      method,
      status: "pending",
      tokenHash: hashToken(token),
      expiresAt,
      evidenceJson: JSON.stringify({ domain: product.normalizedDomain }),
      updatedAt: now,
    })
    .returning({ id: productVerifications.id });

  const verificationId = inserted[0]?.id;
  if (!verificationId) {
    return { status: "rejected", reason: "insert_failed" };
  }

  return {
    status: "issued",
    verificationId,
    method,
    token,
    expiresAt,
    instructions: {
      dnsTxtHost: `_kingof.${product.normalizedDomain}`,
      dnsTxtValue: token,
      metaTag: `<meta name="kingof-verification" content="${token}" />`,
      wellKnownPath: "/.well-known/kingof-verification.txt",
      wellKnownBody: token,
    },
  };
}

async function fetchText(url: string, httpGet?: HttpGet): Promise<string | null> {
  if (httpGet) {
    const res = await httpGet(url);
    return res.ok ? res.text : null;
  }
  try {
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
      headers: { accept: "text/html,text/plain,*/*" },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

export async function defaultResolveTxt(hostname: string): Promise<string[][]> {
  return dns.resolveTxt(hostname);
}

/**
 * Check pending verification via DNS TXT, meta tag, or well-known file.
 */
export async function checkDomainVerification(input: {
  db: Db;
  productId: string;
  resolveTxt?: DnsTxtResolver;
  httpGet?: HttpGet;
  now?: Date;
}): Promise<CheckDomainVerificationResult> {
  const now = input.now ?? new Date();
  const resolveTxt = input.resolveTxt ?? defaultResolveTxt;

  const [product] = await input.db
    .select({
      id: products.id,
      normalizedDomain: products.normalizedDomain,
      url: products.url,
    })
    .from(products)
    .where(eq(products.id, input.productId))
    .limit(1);

  if (!product) {
    return { status: "rejected", reason: "product_not_found" };
  }

  const [pending] = await input.db
    .select({
      id: productVerifications.id,
      method: productVerifications.method,
      tokenHash: productVerifications.tokenHash,
      expiresAt: productVerifications.expiresAt,
      status: productVerifications.status,
    })
    .from(productVerifications)
    .where(
      and(
        eq(productVerifications.productId, product.id),
        eq(productVerifications.status, "pending"),
      ),
    )
    .orderBy(desc(productVerifications.createdAt))
    .limit(1);

  if (!pending || !pending.tokenHash) {
    return { status: "rejected", reason: "no_pending_verification" };
  }

  if (pending.expiresAt && now > pending.expiresAt) {
    await input.db
      .update(productVerifications)
      .set({ status: "expired", updatedAt: now })
      .where(eq(productVerifications.id, pending.id));
    return { status: "rejected", reason: "verification_expired" };
  }

  const domain = product.normalizedDomain;
  let found = false;
  let methodUsed: VerificationMethod =
    pending.method === "meta_tag" || pending.method === "well_known" || pending.method === "dns_txt"
      ? pending.method
      : "dns_txt";

  // Try DNS TXT
  try {
    const records = await resolveTxt(`_kingof.${domain}`);
    const flat = records.flat();
    for (const value of flat) {
      if (hashToken(value.trim()) === pending.tokenHash) {
        found = true;
        methodUsed = "dns_txt";
        break;
      }
    }
  } catch {
    // DNS miss is normal
  }

  if (!found) {
    const origin = `https://${domain}`;
    const html = await fetchText(origin, input.httpGet);
    if (html) {
      const metaMatch = html.match(
        /<meta[^>]+name=["']kingof-verification["'][^>]+content=["']([^"']+)["']/i,
      );
      const altMatch = html.match(
        /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']kingof-verification["']/i,
      );
      const token = metaMatch?.[1] ?? altMatch?.[1];
      if (token && hashToken(token.trim()) === pending.tokenHash) {
        found = true;
        methodUsed = "meta_tag";
      }
    }
  }

  if (!found) {
    const body = await fetchText(
      `https://${domain}/.well-known/kingof-verification.txt`,
      input.httpGet,
    );
    if (body && hashToken(body.trim()) === pending.tokenHash) {
      found = true;
      methodUsed = "well_known";
    }
  }

  if (!found) {
    return { status: "pending", reason: "token_not_found" };
  }

  await input.db
    .update(productVerifications)
    .set({
      status: "verified",
      method: methodUsed,
      verifiedAt: now,
      updatedAt: now,
      evidenceJson: JSON.stringify({ domain, method: methodUsed }),
    })
    .where(eq(productVerifications.id, pending.id));

  return { status: "verified", method: methodUsed, verifiedAt: now };
}
