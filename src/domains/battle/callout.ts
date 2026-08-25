import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { getDb } from "@/db";
import {
  adminAudits,
  battles,
  challengerCandidates,
  challengerWindows,
  products,
  socialCallouts,
} from "@/db/schema";
import type { SocialVerificationProvider } from "./social-provider";
import { createMockSocialProvider } from "./social-provider.mock";

type Db = ReturnType<typeof getDb>;

export function buildCalloutToken(): string {
  return `ko_callout_${randomBytes(24).toString("base64url")}`;
}

export function getSocialProvider(): SocialVerificationProvider {
  const live = process.env.FEATURE_X_CALLOUT_LIVE === "1";
  // Live X not implemented in V1 — always mock unless explicitly wired later.
  return createMockSocialProvider({ forceVerify: !live ? true : false });
}

export type CreateCalloutResult =
  | {
      status: "created";
      calloutId: string;
      verificationToken: string;
      generatedText: string;
      challengePath: string;
    }
  | { status: "rejected"; reason: string };

export async function createSocialCallout(input: {
  db: Db;
  productId: string;
  battleId?: string | null;
  siteOrigin?: string;
}): Promise<CreateCalloutResult> {
  const [product] = await input.db
    .select({ id: products.id, name: products.name, xHandle: products.xHandle })
    .from(products)
    .where(eq(products.id, input.productId))
    .limit(1);

  if (!product) {
    return { status: "rejected", reason: "product_not_found" };
  }

  const verificationToken = buildCalloutToken();
  const challengePath = `/challenge/${verificationToken}`;
  const origin = input.siteOrigin?.replace(/\/$/, "") ?? "https://kingof.lol";
  const challengeUrl = `${origin}${challengePath}`;
  const handle = product.xHandle ? `@${product.xHandle.replace(/^@/, "")}` : product.name;
  const generatedText = `I accept the Crown Challenge for ${product.name} on KINGOF. ${handle} — verify: ${challengeUrl}`;

  const inserted = await input.db
    .insert(socialCallouts)
    .values({
      productId: product.id,
      battleId: input.battleId ?? null,
      provider: "x",
      verificationToken,
      verificationStatus: "pending",
      generatedText,
    })
    .returning({ id: socialCallouts.id });

  if (!inserted[0]) {
    return { status: "rejected", reason: "insert_failed" };
  }

  return {
    status: "created",
    calloutId: inserted[0].id,
    verificationToken,
    generatedText,
    challengePath,
  };
}

export type VerifyCalloutResult =
  | { status: "verified"; calloutId: string; mode: "provider" | "manual" }
  | { status: "rejected"; reason: string };

async function markCandidateActivated(db: Db, productId: string, now: Date): Promise<void> {
  const windows = await db
    .select({
      id: challengerWindows.id,
      targetBattleId: challengerWindows.targetBattleId,
    })
    .from(challengerWindows)
    .where(eq(challengerWindows.selectedProductId, productId));

  for (const w of windows) {
    await db
      .update(challengerCandidates)
      .set({ status: "activated" })
      .where(
        and(eq(challengerCandidates.windowId, w.id), eq(challengerCandidates.productId, productId)),
      );
    await db
      .update(challengerWindows)
      .set({ status: "completed", updatedAt: now })
      .where(eq(challengerWindows.id, w.id));

    if (w.targetBattleId) {
      await db
        .update(battles)
        .set({ status: "scheduled", updatedAt: now })
        .where(eq(battles.id, w.targetBattleId));
    }
  }
}

export async function verifyCalloutWithProvider(input: {
  db: Db;
  verificationToken: string;
  provider?: SocialVerificationProvider;
  now?: Date;
}): Promise<VerifyCalloutResult> {
  const now = input.now ?? new Date();
  const provider = input.provider ?? getSocialProvider();

  const [callout] = await input.db
    .select({
      id: socialCallouts.id,
      productId: socialCallouts.productId,
      verificationStatus: socialCallouts.verificationStatus,
      verificationToken: socialCallouts.verificationToken,
    })
    .from(socialCallouts)
    .where(eq(socialCallouts.verificationToken, input.verificationToken))
    .limit(1);

  if (!callout) {
    return { status: "rejected", reason: "callout_not_found" };
  }

  if (
    callout.verificationStatus === "verified" ||
    callout.verificationStatus === "manual_verified"
  ) {
    return { status: "verified", calloutId: callout.id, mode: "provider" };
  }

  const [product] = await input.db
    .select({ xHandle: products.xHandle })
    .from(products)
    .where(eq(products.id, callout.productId))
    .limit(1);

  const result = await provider.verifyCallout({
    token: callout.verificationToken,
    expectedHandle: product?.xHandle,
  });

  if (result.status !== "verified") {
    return {
      status: "rejected",
      reason: result.status === "not_found" ? "callout_not_found_on_provider" : result.reason,
    };
  }

  await input.db
    .update(socialCallouts)
    .set({
      verificationStatus: "verified",
      externalPostId: result.externalPostId,
      externalUrl: result.externalUrl,
      verifiedAt: now,
      updatedAt: now,
    })
    .where(eq(socialCallouts.id, callout.id));

  await markCandidateActivated(input.db, callout.productId, now);

  return { status: "verified", calloutId: callout.id, mode: "provider" };
}

export async function adminVerifyCallout(input: {
  db: Db;
  verificationToken: string;
  actor: string;
  reason?: string;
  now?: Date;
}): Promise<VerifyCalloutResult> {
  const now = input.now ?? new Date();

  const [callout] = await input.db
    .select({
      id: socialCallouts.id,
      productId: socialCallouts.productId,
      verificationStatus: socialCallouts.verificationStatus,
    })
    .from(socialCallouts)
    .where(eq(socialCallouts.verificationToken, input.verificationToken))
    .limit(1);

  if (!callout) {
    return { status: "rejected", reason: "callout_not_found" };
  }

  const before = JSON.stringify({ verificationStatus: callout.verificationStatus });

  await input.db
    .update(socialCallouts)
    .set({
      verificationStatus: "manual_verified",
      verifiedAt: now,
      updatedAt: now,
    })
    .where(eq(socialCallouts.id, callout.id));

  await input.db.insert(adminAudits).values({
    actor: input.actor,
    action: "callout_manual_verify",
    entityType: "social_callout",
    entityId: callout.id,
    beforeJson: before,
    afterJson: JSON.stringify({ verificationStatus: "manual_verified" }),
    reason: input.reason ?? null,
  });

  await markCandidateActivated(input.db, callout.productId, now);

  return { status: "verified", calloutId: callout.id, mode: "manual" };
}

export function buildKingDefenseShareText(input: {
  kingName: string;
  challengerName: string;
  kingdomName: string;
  battleUrl: string;
}): string {
  return `Defending the Crown of ${input.kingdomName}: ${input.kingName} vs ${input.challengerName}. Vote free on KINGOF — ${input.battleUrl}`;
}
