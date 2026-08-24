"use client";

import type { ChallengerCandidateCard } from "@/domains/battle/queries";
import { ProductLogo } from "@/components/product-logo";

export function TomorrowChallengers({
  candidates,
  title,
  subtitle,
  chooseLabel,
  comingSoonLabel,
}: {
  candidates: ChallengerCandidateCard[];
  title: string;
  subtitle: string;
  chooseLabel: string;
  comingSoonLabel: string;
}) {
  if (candidates.length === 0) return null;

  const totalSupport = candidates.reduce((sum, c) => sum + c.supportCount, 0) || 1;

  return (
    <section className="mt-8 border-t border-border/40 pt-8" aria-labelledby="tomorrow-heading">
      <h2 id="tomorrow-heading" className="text-center text-lg font-semibold text-text">
        ⚔️ {title}
      </h2>
      <p className="mt-1 text-center text-sm text-text-muted">{subtitle}</p>

      <ul className="mt-5 space-y-3">
        {candidates.map((c) => {
          const pct = Math.round((c.supportCount / totalSupport) * 100);
          return (
            <li
              key={c.productId}
              className="flex items-center gap-3 rounded-[var(--radius)] border border-border/60 bg-bg-card/60 px-3 py-3"
            >
              <ProductLogo
                name={c.name}
                iconUrl={c.iconUrl}
                ogImageUrl={c.ogImageUrl}
                domain={c.normalizedDomain}
                size={36}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-text">{c.name}</p>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface">
                  <div className="h-full rounded-full bg-gold/80" style={{ width: `${pct}%` }} />
                </div>
              </div>
              <span className="shrink-0 text-xs tabular-nums text-text-dim">{pct}%</span>
              <button
                type="button"
                disabled
                title={comingSoonLabel}
                className="shrink-0 rounded-md border border-border px-3 py-2 text-xs font-semibold uppercase text-text-dim disabled:cursor-not-allowed"
              >
                {chooseLabel}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-center text-xs text-text-dim">{comingSoonLabel}</p>
    </section>
  );
}
