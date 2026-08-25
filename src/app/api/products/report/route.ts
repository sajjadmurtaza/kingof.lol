import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getDb } from "@/db";
import { issueVisitorId } from "@/domains/battle/visitor";
import { reportProduct } from "@/domains/products/safety";

type Body = { productId?: unknown; reason?: unknown };

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/** POST /api/products/report — queue a product report (no auto-remove). */
export async function POST(request: Request) {
  try {
    let body: Body;
    try {
      body = (await request.json()) as Body;
    } catch {
      return NextResponse.json({ error: "invalid_json" }, { status: 400 });
    }
    if (!isNonEmptyString(body.productId) || !isNonEmptyString(body.reason)) {
      return NextResponse.json({ error: "productId_and_reason_required" }, { status: 400 });
    }
    const { visitorId, setCookie } = issueVisitorId(request.headers.get("cookie"));
    const result = await reportProduct({
      db: getDb(),
      productId: body.productId.trim(),
      reason: body.reason.trim(),
      visitorId,
    });
    const status = result.status === "accepted" ? 200 : 400;
    const response = NextResponse.json(result, { status });
    if (setCookie) response.headers.append("Set-Cookie", setCookie);
    return response;
  } catch (err) {
    Sentry.captureException(err, { tags: { route: "api/products/report" } });
    return NextResponse.json({ error: "report_failed" }, { status: 500 });
  }
}
