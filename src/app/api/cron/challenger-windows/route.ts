import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getDb } from "@/db";
import { processDueChallengerWindows } from "@/domains/battle/challenger";
import { logger } from "@/lib/logger";

/**
 * GET /api/cron/challenger-windows
 * Close due support windows and advance Callout activation timeouts.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  try {
    const db = getDb();
    const summary = await processDueChallengerWindows(db);
    logger.info("challenger_windows_processed", summary);
    return NextResponse.json({ success: true, ...summary });
  } catch (err) {
    Sentry.captureException(err, {
      tags: { route: "api/cron/challenger-windows", failure: "process_failed" },
    });
    return NextResponse.json({ error: "process_failed" }, { status: 500 });
  }
}
