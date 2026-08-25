import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getDb } from "@/db";
import { supportChallenger } from "@/domains/battle/challenger";
import { assertVoteOriginAllowed } from "@/domains/battle/origin";
import { issueVisitorId } from "@/domains/battle/visitor";

type Body = {
  windowId?: unknown;
  productId?: unknown;
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * POST /api/challenger-support
 * Body: { windowId, productId }
 */
export async function POST(request: Request) {
  try {
    const origin = assertVoteOriginAllowed(request);
    if (!origin.ok) {
      return NextResponse.json({ error: origin.reason }, { status: 403 });
    }

    let body: Body;
    try {
      body = (await request.json()) as Body;
    } catch {
      return NextResponse.json({ error: "invalid_json" }, { status: 400 });
    }

    if (!isNonEmptyString(body.windowId) || !isNonEmptyString(body.productId)) {
      return NextResponse.json({ error: "windowId_and_productId_required" }, { status: 400 });
    }

    const { visitorId, setCookie } = issueVisitorId(request.headers.get("cookie"));
    const db = getDb();
    const result = await supportChallenger({
      db,
      windowId: body.windowId.trim(),
      productId: body.productId.trim(),
      visitorId,
    });

    const status = result.status === "accepted" ? 200 : result.status === "duplicate" ? 409 : 400;
    const response = NextResponse.json(result, { status });
    if (setCookie) {
      response.headers.append("Set-Cookie", setCookie);
    }
    return response;
  } catch (err) {
    Sentry.captureException(err, {
      tags: { route: "api/challenger-support", failure: "support_failed" },
    });
    return NextResponse.json({ error: "support_failed" }, { status: 500 });
  }
}
