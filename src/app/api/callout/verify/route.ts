import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getDb } from "@/db";
import { verifyCalloutWithProvider } from "@/domains/battle/callout";

type Body = { verificationToken?: unknown };

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/** POST /api/callout/verify — mock/provider verification (no secrets in client). */
export async function POST(request: Request) {
  try {
    let body: Body;
    try {
      body = (await request.json()) as Body;
    } catch {
      return NextResponse.json({ error: "invalid_json" }, { status: 400 });
    }
    if (!isNonEmptyString(body.verificationToken)) {
      return NextResponse.json({ error: "verificationToken_required" }, { status: 400 });
    }

    const result = await verifyCalloutWithProvider({
      db: getDb(),
      verificationToken: body.verificationToken.trim(),
    });

    if (result.status === "rejected") {
      return NextResponse.json(result, { status: 400 });
    }
    return NextResponse.json(result);
  } catch (err) {
    Sentry.captureException(err, {
      tags: { route: "api/callout/verify", failure: "verify_failed" },
    });
    return NextResponse.json({ error: "verify_failed" }, { status: 500 });
  }
}
