import { ImageResponse } from "next/og";
import { eq } from "drizzle-orm";
import { tryGetDb } from "@/db";
import { battles, products } from "@/db/schema";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = tryGetDb();
  let king = "King";
  let challenger = "Challenger";
  let status = "live";

  if (db) {
    const [row] = await db
      .select({
        status: battles.status,
        kingName: products.name,
        kingId: battles.kingProductId,
        challengerId: battles.challengerProductId,
      })
      .from(battles)
      .innerJoin(products, eq(battles.kingProductId, products.id))
      .where(eq(battles.slug, slug))
      .limit(1);
    if (row) {
      status = row.status;
      king = row.kingName;
      const [chal] = await db
        .select({ name: products.name })
        .from(products)
        .where(eq(products.id, row.challengerId))
        .limit(1);
      if (chal) challenger = chal.name;
    }
  }

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        background: "#1a1410",
        color: "#f5e6d3",
        fontSize: 48,
      }}
    >
      <div style={{ fontSize: 28, letterSpacing: 8 }}>KINGOF</div>
      <div style={{ marginTop: 24, fontSize: 56, fontWeight: 700 }}>
        {king} vs {challenger}
      </div>
      <div style={{ marginTop: 16, fontSize: 28, textTransform: "uppercase" }}>{status}</div>
    </div>,
    { ...size },
  );
}
