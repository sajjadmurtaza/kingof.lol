"use client";

import { useState } from "react";
import type { ChallengerCandidateCard } from "@/domains/battle/queries";
import { ProductLogo } from "@/components/product-logo";

export function TomorrowChallengers({
  windowId,
  candidates,
  title,
  subtitle,
  chooseLabel,
  supportFailedLabel,
  alreadySupportedLabel,
  supportedLabel,
}: {
  windowId: string;
  candidates: ChallengerCandidateCard[];
  title: string;
  subtitle: string;
  chooseLabel: string;
  supportFailedLabel: string;
  alreadySupportedLabel: string;
  supportedLabel: string;
}) {
  const [local, setLocal] = useState(candidates);
  const [supportedProductId, setSupportedProductId] = useState<string | null>(null);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (local.length === 0) return null;

  const totalSupport = local.reduce((sum, c) => sum + c.supportCount, 0) || 1;
  const locked = supportedProductId !== null;

  async function onChoose(productId: string) {
    if (locked || busyProductId) return;
    setError(null);
    setBusyProductId(productId);
    try {
      const res = await fetch("/api/challenger-support", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ windowId, productId }),
      });
      const body = (await res.json()) as {
        status?: string;
        reason?: string;
        supportCount?: number;
        productId?: string;
      };

      if (res.status === 409 || body.status === "duplicate") {
        setSupportedProductId(productId);
        setError(alreadySupportedLabel);
        return;
      }

      if (!res.ok || body.status !== "accepted" || typeof body.supportCount !== "number") {
        setError(supportFailedLabel);
        return;
      }

      setLocal((prev) =>
        prev.map((c) =>
          c.productId === productId ? { ...c, supportCount: body.supportCount! } : c,
        ),
      );
      setSupportedProductId(productId);
    } catch {
      setError(supportFailedLabel);
    } finally {
      setBusyProductId(null);
    }
  }

  return (
    <section className="mt-8 border-t border-border/40 pt-8" aria-labelledby="tomorrow-heading">
      <h2 id="tomorrow-heading" className="text-center text-lg font-semibold text-text">
        ⚔️ {title}
      </h2>
      <p className="mt-1 text-center text-sm text-text-muted">{subtitle}</p>

      <ul className="mt-5 space-y-3">
        {local.map((c) => {
          const pct = Math.round((c.supportCount / totalSupport) * 100);
          const isMine = supportedProductId === c.productId;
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
                disabled={locked || busyProductId !== null}
                onClick={() => onChoose(c.productId)}
                className="shrink-0 rounded-md border border-border px-3 py-2 text-xs font-semibold uppercase text-text enabled:hover:border-gold enabled:hover:text-gold disabled:cursor-not-allowed disabled:text-text-dim"
              >
                {busyProductId === c.productId ? "…" : isMine ? supportedLabel : chooseLabel}
              </button>
            </li>
          );
        })}
      </ul>
      {error && (
        <p className="mt-3 text-center text-xs text-danger" role="status">
          {error}
        </p>
      )}
      {locked && !error && (
        <p className="mt-3 text-center text-xs text-success" role="status">
          {supportedLabel}
        </p>
      )}
    </section>
  );
}
