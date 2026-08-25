import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { tryGetDb } from "@/db";
import { kingdoms, products } from "@/db/schema";
import { buildPageMetadata } from "@/domains/marketing/seo-metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const t = await getTranslations({ locale, namespace: "app.battlePages" });

  let name = slug;
  const db = tryGetDb();
  if (db) {
    const [kingdom] = await db
      .select({ name: kingdoms.name })
      .from(kingdoms)
      .where(eq(kingdoms.slug, slug))
      .limit(1);
    if (kingdom) name = kingdom.name;
  }

  return buildPageMetadata({
    title: t("kingdomMetaTitle", { name }),
    description: t("kingdomMetaDesc", { name }),
    path: `/${locale}/kingdoms/${slug}`,
    hreflangPath: `/kingdoms/${slug}`,
  });
}

export default async function KingdomPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "app.battle" });
  const db = tryGetDb();
  if (!db) notFound();

  const [kingdom] = await db
    .select({
      id: kingdoms.id,
      name: kingdoms.name,
      slug: kingdoms.slug,
      currentKingProductId: kingdoms.currentKingProductId,
    })
    .from(kingdoms)
    .where(eq(kingdoms.slug, slug))
    .limit(1);

  if (!kingdom) notFound();

  let kingName: string | null = null;
  if (kingdom.currentKingProductId) {
    const [king] = await db
      .select({ name: products.name })
      .from(products)
      .where(eq(products.id, kingdom.currentKingProductId))
      .limit(1);
    kingName = king?.name ?? null;
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-12 text-center">
      <h1 className="text-3xl font-bold text-text">{kingdom.name}</h1>
      <p className="mt-2 text-text-muted">{t("freeLine")}</p>
      {kingName && <p className="mt-6 text-lg text-text">👑 Current King: {kingName}</p>}
      <Link
        href={`/${locale}`}
        className="mt-8 inline-block rounded-[var(--radius)] bg-gold px-4 py-3 text-sm font-bold uppercase text-[color:var(--on-gold)]"
      >
        {t("live")}
      </Link>
    </main>
  );
}
