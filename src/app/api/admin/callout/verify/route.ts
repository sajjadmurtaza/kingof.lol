import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getDb } from "@/db";
import { adminVerifyCallout } from "@/domains/battle/callout";

type Body = {
  verificationToken?: unknown;
  reason?: unknown;
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * POST /api/admin/callout/verify
 * Authorization: Bearer ADMIN_API_TOKEN
 * Body: { verificationToken, reason? }
 */
export async function POST(request: Request) {
  try {
    const expected = process.env.ADMIN_API_TOKEN?.trim();
    if (!expected) {
      return NextResponse.json({ error: "admin_not_configured" }, { status: 503 });
    }
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${expected}`) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    let body: Body;
    try {
      body = (await request.json()) as Body;
    } catch {
      return NextResponse.json({ error: "invalid_json" }, { status: 400 });
    }

    if (!isNonEmptyString(body.verificationToken)) {
      return NextResponse.json({ error: "verificationToken_required" }, { status: 400 });
    }

    const db = getDb();
    const result = await adminVerifyCallout({
      db,
      verificationToken: body.verificationToken.trim(),
      actor: "admin_token",
      reason: isNonEmptyString(body.reason) ? body.reason.trim() : undefined,
    });

    if (result.status === "rejected") {
      return NextResponse.json(result, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    Sentry.captureException(err, {
      tags: { route: "api/admin/callout/verify", failure: "admin_verify_failed" },
    });
    return NextResponse.json({ error: "admin_verify_failed" }, { status: 500 });
  }
}
