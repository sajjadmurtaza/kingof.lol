import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getDb } from "@/db";
import { appendVotedBattleCookie } from "@/domains/battle/format";
import { assertVoteOriginAllowed } from "@/domains/battle/origin";
import { issueVisitorId } from "@/domains/battle/visitor";
import { castCrownVote } from "@/domains/battle/vote";

type VoteBody = {
  battleId?: unknown;
  productId?: unknown;
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * POST /api/vote
 * Body: { battleId, productId }
 * Sets ko_vid cookie when needed. Server is authoritative for all competition rules.
 */
export async function POST(request: Request) {
  try {
    const origin = assertVoteOriginAllowed(request);
    if (!origin.ok) {
      return NextResponse.json({ error: origin.reason }, { status: 403 });
    }

    let body: VoteBody;
    try {
      body = (await request.json()) as VoteBody;
    } catch {
      return NextResponse.json({ error: "invalid_json" }, { status: 400 });
    }

    if (!isNonEmptyString(body.battleId) || !isNonEmptyString(body.productId)) {
      return NextResponse.json({ error: "battleId_and_productId_required" }, { status: 400 });
    }

    const { visitorId, setCookie } = issueVisitorId(request.headers.get("cookie"));
    const db = getDb();
    const result = await castCrownVote({
      db,
      battleId: body.battleId.trim(),
      productId: body.productId.trim(),
      visitorId,
      request,
    });

    const status = result.status === "accepted" ? 200 : result.status === "duplicate" ? 409 : 400;
    const response = NextResponse.json(result, { status });
    if (setCookie) {
      response.headers.append("Set-Cookie", setCookie);
    }
    if (result.status === "accepted" || result.status === "duplicate") {
      response.headers.append(
        "Set-Cookie",
        appendVotedBattleCookie(request.headers.get("cookie"), body.battleId.trim()),
      );
    }
    return response;
  } catch (err) {
    Sentry.captureException(err, {
      tags: { route: "api/vote", failure: "vote_failed" },
    });
    return NextResponse.json({ error: "vote_failed" }, { status: 500 });
  }
}
