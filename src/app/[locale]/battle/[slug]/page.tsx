import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { tryGetDb } from "@/db";
import { battles, kingdoms, products } from "@/db/schema";
import { buildPageMetadata } from "@/domains/marketing/seo-metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  return buildPageMetadata({
    title: `Battle ${slug} — KINGOF`,
    description: "Crown Battle on KINGOF — free to vote, impossible to buy.",
    path: `/${locale}/battle/${slug}`,
    hreflangPath: `/battle/${slug}`,
  });
}

export default async function BattlePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "app.battle" });
  const db = tryGetDb();
  if (!db) notFound();

  const [row] = await db
    .select({
      id: battles.id,
      slug: battles.slug,
      status: battles.status,
      validKingVotes: battles.validKingVotes,
      validChallengerVotes: battles.validChallengerVotes,
      kingName: products.name,
      kingdomName: kingdoms.name,
    })
    .from(battles)
    .innerJoin(products, eq(battles.kingProductId, products.id))
    .innerJoin(kingdoms, eq(battles.kingdomId, kingdoms.id))
    .where(eq(battles.slug, slug))
    .limit(1);

  if (!row) notFound();

  const [challenger] = await db
    .select({ name: products.name })
    .from(battles)
    .innerJoin(products, eq(battles.challengerProductId, products.id))
    .where(eq(battles.id, row.id))
    .limit(1);

  return (
    <main className="mx-auto max-w-2xl px-4 py-12 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-gold">KINGOF</p>
      <h1 className="mt-2 text-3xl font-bold text-text">{row.kingdomName}</h1>
      <p className="mt-2 text-text-muted">
        {row.kingName} vs {challenger?.name ?? "Challenger"}
      </p>
      <p className="mt-4 text-sm uppercase text-text-dim">{row.status}</p>
      {row.status === "completed" && (
        <p className="mt-2 tabular-nums text-text">
          {row.validKingVotes} – {row.validChallengerVotes}
        </p>
      )}
      <p className="mt-6 text-sm text-text-muted">{t("freeLine")}</p>
      <Link href={`/${locale}`} className="mt-8 inline-block text-gold underline">
        {t("tagline")}
      </Link>
    </main>
  );
}
