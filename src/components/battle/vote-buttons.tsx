"use client";

import { ProductLogo } from "@/components/product-logo";
import type { BattleProductCard } from "@/domains/battle/queries";
import { votePercents } from "@/domains/battle/format";

export function VoteButtons({
  king,
  challenger,
  validKingVotes,
  validChallengerVotes,
  reveal,
  disabled,
  votingProductId,
  onVote,
  voteKingLabel,
  voteChallengerLabel,
}: {
  king: BattleProductCard;
  challenger: BattleProductCard;
  validKingVotes: number;
  validChallengerVotes: number;
  reveal: boolean;
  disabled: boolean;
  votingProductId: string | null;
  onVote: (productId: string) => void;
  voteKingLabel: string;
  voteChallengerLabel: string;
}) {
  const percents = votePercents(validKingVotes, validChallengerVotes, reveal);

  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
      <SideCard
        product={king}
        role="king"
        percent={percents?.king ?? null}
        disabled={disabled}
        busy={votingProductId === king.id}
        label={voteKingLabel}
        onVote={() => onVote(king.id)}
      />
      <SideCard
        product={challenger}
        role="challenger"
        percent={percents?.challenger ?? null}
        disabled={disabled}
        busy={votingProductId === challenger.id}
        label={voteChallengerLabel}
        onVote={() => onVote(challenger.id)}
      />
    </div>
  );
}

function SideCard({
  product,
  role,
  percent,
  disabled,
  busy,
  label,
  onVote,
}: {
  product: BattleProductCard;
  role: "king" | "challenger";
  percent: number | null;
  disabled: boolean;
  busy: boolean;
  label: string;
  onVote: () => void;
}) {
  const crown = role === "king";
  return (
    <div
      className={`flex flex-col rounded-[var(--radius-lg)] border p-4 sm:p-5 ${
        crown
          ? "border-[color:var(--gold-dim)] bg-[color:var(--king-glow)]"
          : "border-border bg-bg-card"
      }`}
    >
      <div className="mb-3 flex items-center gap-3">
        <ProductLogo
          name={product.name}
          iconUrl={product.iconUrl}
          ogImageUrl={product.ogImageUrl}
          domain={product.normalizedDomain}
          size={48}
        />
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-text-dim">
            {crown ? "👑 Current King" : "⚔️ Challenger"}
          </p>
          <p className="truncate text-lg font-semibold text-text">{product.name}</p>
          <p className="truncate text-sm text-text-muted">{product.tagline}</p>
        </div>
      </div>

      {percent !== null && (
        <div className="mb-3" aria-hidden={false}>
          <div className="mb-1 flex justify-between text-xs text-text-dim">
            <span>{percent}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface">
            <div
              className={`h-full rounded-full ${crown ? "bg-gold" : "bg-product-name"}`}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={onVote}
        disabled={disabled || busy}
        className="mt-auto min-h-12 w-full rounded-[var(--radius)] bg-gold px-4 py-3 text-sm font-bold uppercase tracking-wide text-[color:var(--on-gold)] transition enabled:hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      >
        {busy ? "…" : label}
      </button>
    </div>
  );
}
