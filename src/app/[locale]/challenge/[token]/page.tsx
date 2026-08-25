import { eq } from "drizzle-orm";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { tryGetDb } from "@/db";
import { products, socialCallouts } from "@/db/schema";
import { buildKingDefenseShareText } from "@/domains/battle/callout";
import { CalloutChallengeClient } from "@/components/battle/callout-challenge-client";

export default async function ChallengePage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "app.challenge" });

  const db = tryGetDb();
  if (!db) notFound();

  const [row] = await db
    .select({
      calloutId: socialCallouts.id,
      verificationToken: socialCallouts.verificationToken,
      verificationStatus: socialCallouts.verificationStatus,
      generatedText: socialCallouts.generatedText,
      productName: products.name,
      productSlug: products.slug,
    })
    .from(socialCallouts)
    .innerJoin(products, eq(socialCallouts.productId, products.id))
    .where(eq(socialCallouts.verificationToken, token))
    .limit(1);

  if (!row) notFound();

  const verified =
    row.verificationStatus === "verified" || row.verificationStatus === "manual_verified";

  const defenseShare = buildKingDefenseShareText({
    kingName: "King",
    challengerName: row.productName,
    kingdomName: "King of AI Coding",
    battleUrl: `https://kingof.lol/${locale}`,
  });

  return (
    <main className="mx-auto max-w-xl px-4 py-12">
      <p className="text-sm font-semibold uppercase tracking-wider text-gold">KINGOF</p>
      <h1 className="mt-2 text-3xl font-bold text-text">{t("title")}</h1>
      <p className="mt-2 text-text-muted">{t("subtitle", { name: row.productName })}</p>

      <div className="mt-8 rounded-[var(--radius-lg)] border border-border bg-bg-card p-4">
        <p className="text-xs font-semibold uppercase text-text-dim">{t("postThis")}</p>
        <p className="mt-2 whitespace-pre-wrap text-sm text-text">{row.generatedText}</p>
      </div>

      <p className="mt-4 text-sm text-text-muted">{t("domainNote")}</p>

      <div className="mt-6">
        <CalloutChallengeClient
          token={row.verificationToken}
          initiallyVerified={verified}
          labels={{
            verify: t("verify"),
            verified: t("verified"),
            failed: t("failed"),
            defenseShareLabel: t("defenseShare"),
          }}
          defenseShareText={defenseShare}
        />
      </div>
    </main>
  );
}
