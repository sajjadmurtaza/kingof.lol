import type { Metadata } from "next";
import { desc, isNotNull } from "drizzle-orm";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { tryGetDb } from "@/db";
import { products, reigns } from "@/db/schema";
import { buildPageMetadata } from "@/domains/marketing/seo-metadata";
import { eq } from "drizzle-orm";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return buildPageMetadata({
    title: "Hall of Kings — KINGOF",
    description: "Past Crown reigns on KINGOF.",
    path: `/${locale}/hall-of-kings`,
    hreflangPath: "/hall-of-kings",
  });
}

export default async function HallOfKingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "app.battle" });
  const db = tryGetDb();

  const rows = db
    ? await db
        .select({
          productName: products.name,
          defenses: reigns.defenses,
          startedAt: reigns.startedAt,
          endedAt: reigns.endedAt,
        })
        .from(reigns)
        .innerJoin(products, eq(reigns.productId, products.id))
        .where(isNotNull(reigns.endedAt))
        .orderBy(desc(reigns.endedAt))
        .limit(50)
    : [];

  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-3xl font-bold text-text">Hall of Kings</h1>
      <p className="mt-2 text-text-muted">{t("freeLine")}</p>
      <ul className="mt-8 space-y-3">
        {rows.length === 0 && <li className="text-text-dim">No past reigns yet.</li>}
        {rows.map((r, i) => (
          <li
            key={`${r.productName}-${i}`}
            className="rounded-[var(--radius)] border border-border px-4 py-3"
          >
            <p className="font-semibold text-text">👑 {r.productName}</p>
            <p className="text-sm text-text-muted">
              {r.defenses} defenses · {r.startedAt.toISOString().slice(0, 10)}
              {r.endedAt ? ` → ${r.endedAt.toISOString().slice(0, 10)}` : ""}
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}
