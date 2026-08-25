"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { LiveBattleHomepage } from "@/domains/battle/queries";
import { votePercents, reignDayCount } from "@/domains/battle/format";
import { AfterVote } from "./after-vote";
import { BattleCountdown } from "./countdown";
import { VoteButtons } from "./vote-buttons";
import { TomorrowChallengers } from "./tomorrow-challengers";

export function BattleArena({
  battle,
  initialRevealed,
}: {
  battle: LiveBattleHomepage | null;
  initialRevealed: boolean;
}) {
  const t = useTranslations("app.battle");

  if (!battle) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-2xl font-semibold text-gold">👑 KINGOF</p>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-text sm:text-4xl">
          {t("tagline")}
        </h1>
        <p className="mt-3 text-text-muted">{t("freeLine")}</p>
        <p className="mt-10 text-lg text-text">{t("emptyTitle")}</p>
        <p className="mt-2 text-sm text-text-muted">{t("emptyBody")}</p>
      </section>
    );
  }

  return <BattleArenaLive battle={battle} initialRevealed={initialRevealed} />;
}

function BattleArenaLive({
  battle,
  initialRevealed,
}: {
  battle: LiveBattleHomepage;
  initialRevealed: boolean;
}) {
  const t = useTranslations("app.battle");
  const [revealed, setRevealed] = useState(initialRevealed);
  const [kingVotes, setKingVotes] = useState(battle.validKingVotes);
  const [challengerVotes, setChallengerVotes] = useState(battle.validChallengerVotes);
  const [totalVotes, setTotalVotes] = useState(battle.validVoteCount);
  const [votingProductId, setVotingProductId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [votedSide, setVotedSide] = useState<"king" | "challenger" | null>(null);

  const days = reignDayCount(new Date(battle.reignStartedAt));
  const percents = votePercents(kingVotes, challengerVotes, revealed);

  async function onVote(productId: string) {
    setError(null);
    setVotingProductId(productId);
    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ battleId: battle.battleId, productId }),
      });
      const body = (await res.json()) as {
        status?: string;
        reason?: string;
        summary?: {
          validKingVotes: number;
          validChallengerVotes: number;
          validVoteCount: number;
        };
        selectedProductId?: string;
      };

      if (res.status === 409 || body.status === "duplicate") {
        setRevealed(true);
        setError(t("alreadyVoted"));
        return;
      }

      if (!res.ok || body.status !== "accepted" || !body.summary) {
        setError(t("voteFailed"));
        return;
      }

      setKingVotes(body.summary.validKingVotes);
      setChallengerVotes(body.summary.validChallengerVotes);
      setTotalVotes(body.summary.validVoteCount);
      setRevealed(true);
      setVotedSide(productId === battle.king.id ? "king" : "challenger");
    } catch {
      setError(t("voteFailed"));
    } finally {
      setVotingProductId(null);
    }
  }

  return (
    <section className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:pt-12">
      <header className="text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold">KINGOF 👑</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-text sm:text-4xl md:text-5xl">
          {t("tagline")}
        </h1>
        <p className="mt-2 text-base text-text-muted">{t("freeLine")}</p>
      </header>

      <div className="mt-8 text-center">
        <p className="inline-flex items-center gap-2 rounded-full border border-danger/40 bg-danger/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-danger">
          <span className="inline-block h-2 w-2 rounded-full bg-danger" aria-hidden />
          {t("live")}
        </p>
        <h2 className="mt-4 text-xl font-semibold uppercase tracking-wide text-text sm:text-2xl">
          {battle.kingdomName}
        </h2>
      </div>

      <p className="mt-6 text-center text-sm font-medium text-text-dim">{t("whoShouldRule")}</p>

      <div className="mt-4">
        <VoteButtons
          king={battle.king}
          challenger={battle.challenger}
          validKingVotes={kingVotes}
          validChallengerVotes={challengerVotes}
          reveal={revealed}
          disabled={revealed || votingProductId !== null}
          votingProductId={votingProductId}
          onVote={onVote}
          voteKingLabel={t("voteKing", { name: battle.king.name })}
          voteChallengerLabel={t("voteChallenger", { name: battle.challenger.name })}
        />
      </div>

      <div className="mt-5">
        <BattleCountdown endsAtIso={battle.endsAt ? new Date(battle.endsAt).toISOString() : null} />
      </div>

      <p className="mt-2 text-center text-xs text-text-dim">{t("noSignup")}</p>

      {error && (
        <p className="mt-3 text-center text-sm text-danger" role="status">
          {error}
        </p>
      )}

      {revealed && (
        <div className="mt-6">
          <AfterVote message={votedSide ? t("yourVoteCounts") : t("alreadyVoted")}>
            {percents && (
              <p className="mt-2 text-sm tabular-nums text-text-muted">
                {battle.king.name} {percents.king}% · {battle.challenger.name} {percents.challenger}
                %
              </p>
            )}
            <p className="mt-1 text-xs text-text-dim">{t("validVotes", { count: totalVotes })}</p>
          </AfterVote>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-text-muted">
        👑 {battle.king.name} · {t("dayReign", { days })}
        <span className="mx-2 text-text-dim">·</span>
        🛡️ {t("defenses", { count: battle.defenses })}
      </p>

      {revealed && battle.challengerWindowId && (
        <TomorrowChallengers
          windowId={battle.challengerWindowId}
          candidates={battle.candidates}
          title={t("tomorrowTitle")}
          subtitle={t("tomorrowSubtitle")}
          chooseLabel={t("choose")}
          supportFailedLabel={t("supportFailed")}
          alreadySupportedLabel={t("alreadySupported")}
          supportedLabel={t("supported")}
        />
      )}
    </section>
  );
}
