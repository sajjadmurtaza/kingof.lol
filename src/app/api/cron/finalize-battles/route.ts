import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getDb } from "@/db";
import { finalizeDueBattles } from "@/domains/battle/finalize-due";
import { notifySlack } from "@/lib/slack";
import { logger } from "@/lib/logger";

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const db = getDb();
    const summary = await finalizeDueBattles({ db });
    logger.info("Finalize due battles cron", {
      processed: summary.processed,
      defended: summary.defended,
      dethroned: summary.dethroned,
    });
    return NextResponse.json({ success: true, ...summary });
  } catch (err) {
    Sentry.captureException(err, {
      tags: { route: "api/cron/finalize-battles", failure: "cron_finalize_failed" },
    });
    notifySlack("🟠 Finalize battles cron failed");
    return NextResponse.json({ error: "Cron failed" }, { status: 500 });
  }
}
