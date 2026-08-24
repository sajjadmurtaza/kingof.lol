"use client";

import { useState } from "react";
import type { LiveBattleHomepage } from "@/domains/battle/queries";
import { votePercents, reignDayCount } from "@/domains/battle/format";
import { AfterVote } from "./after-vote";
import { BattleCountdown } from "./countdown";
import { VoteButtons } from "./vote-buttons";
import { TomorrowChallengers } from "./tomorrow-challengers";

type Labels = {
  tagline: string;
  freeLine: string;
  live: string;
  whoShouldRule: string;
  voteKing: string;
  voteChallenger: string;
  noSignup: string;
  yourVoteCounts: string;
  validVotes: string;
  dayReign: string;
  defenses: string;
  tomorrowTitle: string;
  tomorrowSubtitle: string;
  choose: string;
  supportSoon: string;
  voteFailed: string;
  alreadyVoted: string;
  emptyTitle: string;
  emptyBody: string;
};

export function BattleArena({
  battle,
  initialRevealed,
  labels,
}: {
  battle: LiveBattleHomepage | null;
  initialRevealed: boolean;
  labels: Labels;
}) {
  if (!battle) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-2xl font-semibold text-gold">👑 KINGOF</p>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-text sm:text-4xl">
          {labels.tagline}
        </h1>
        <p className="mt-3 text-text-muted">{labels.freeLine}</p>
        <p className="mt-10 text-lg text-text">{labels.emptyTitle}</p>
        <p className="mt-2 text-sm text-text-muted">{labels.emptyBody}</p>
      </section>
    );
  }

  return <BattleArenaLive battle={battle} initialRevealed={initialRevealed} labels={labels} />;
}

function BattleArenaLive({
  battle,
  initialRevealed,
  labels,
}: {
  battle: LiveBattleHomepage;
  initialRevealed: boolean;
  labels: Labels;
}) {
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
        setError(labels.alreadyVoted);
        return;
      }

      if (!res.ok || body.status !== "accepted" || !body.summary) {
        setError(labels.voteFailed);
        return;
      }

      setKingVotes(body.summary.validKingVotes);
      setChallengerVotes(body.summary.validChallengerVotes);
      setTotalVotes(body.summary.validVoteCount);
      setRevealed(true);
      setVotedSide(productId === battle.king.id ? "king" : "challenger");
    } catch {
      setError(labels.voteFailed);
    } finally {
      setVotingProductId(null);
    }
  }

  return (
    <section className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:pt-12">
      <header className="text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold">KINGOF 👑</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-text sm:text-4xl md:text-5xl">
          {labels.tagline}
        </h1>
        <p className="mt-2 text-base text-text-muted">{labels.freeLine}</p>
      </header>

      <div className="mt-8 text-center">
        <p className="inline-flex items-center gap-2 rounded-full border border-danger/40 bg-danger/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-danger">
          <span className="inline-block h-2 w-2 rounded-full bg-danger" aria-hidden />
          {labels.live}
        </p>
        <h2 className="mt-4 text-xl font-semibold uppercase tracking-wide text-text sm:text-2xl">
          {battle.kingdomName}
        </h2>
      </div>

      <p className="mt-6 text-center text-sm font-medium text-text-dim">{labels.whoShouldRule}</p>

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
          voteKingLabel={labels.voteKing.replace("{name}", battle.king.name)}
          voteChallengerLabel={labels.voteChallenger.replace("{name}", battle.challenger.name)}
        />
      </div>

      <div className="mt-5">
        <BattleCountdown endsAtIso={battle.endsAt ? new Date(battle.endsAt).toISOString() : null} />
      </div>

      <p className="mt-2 text-center text-xs text-text-dim">{labels.noSignup}</p>

      {error && (
        <p className="mt-3 text-center text-sm text-danger" role="status">
          {error}
        </p>
      )}

      {revealed && (
        <div className="mt-6">
          <AfterVote message={votedSide ? labels.yourVoteCounts : labels.alreadyVoted}>
            {percents && (
              <p className="mt-2 text-sm tabular-nums text-text-muted">
                {battle.king.name} {percents.king}% · {battle.challenger.name} {percents.challenger}
                %
              </p>
            )}
            <p className="mt-1 text-xs text-text-dim">
              {labels.validVotes.replace("{count}", String(totalVotes))}
            </p>
          </AfterVote>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-text-muted">
        👑 {battle.king.name} · {labels.dayReign.replace("{days}", String(days))}
        <span className="mx-2 text-text-dim">·</span>
        🛡️ {labels.defenses.replace("{count}", String(battle.defenses))}
      </p>

      {revealed && (
        <TomorrowChallengers
          candidates={battle.candidates}
          title={labels.tomorrowTitle}
          subtitle={labels.tomorrowSubtitle}
          chooseLabel={labels.choose}
          comingSoonLabel={labels.supportSoon}
        />
      )}
    </section>
  );
}
