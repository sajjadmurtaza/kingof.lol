"use client";

import { useSyncExternalStore } from "react";
import { formatCountdown } from "@/domains/battle/format";

function subscribeClock(onStoreChange: () => void) {
  const reduced =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const id = window.setInterval(onStoreChange, reduced ? 1000 : 250);
  return () => window.clearInterval(id);
}

function useClientNow(enabled: boolean): number {
  return useSyncExternalStore(
    (onStoreChange) => {
      if (!enabled) return () => {};
      return subscribeClock(onStoreChange);
    },
    () => Date.now(),
    () => 0,
  );
}

export function BattleCountdown({ endsAtIso }: { endsAtIso: string | null }) {
  const nowMs = useClientNow(Boolean(endsAtIso));

  if (!endsAtIso) {
    return (
      <p className="text-center text-sm tabular-nums text-text-dim" aria-live="off">
        —:—:—
      </p>
    );
  }

  // Server snapshot is 0 → placeholder until client hydrate (avoids clock-skew mismatch).
  const label = nowMs === 0 ? "—:—:—" : formatCountdown(new Date(endsAtIso), new Date(nowMs));

  return (
    <p
      className="text-center font-mono text-lg tabular-nums tracking-wide text-gold sm:text-xl"
      aria-live="off"
      title="Time remaining"
      suppressHydrationWarning
    >
      <span className="sr-only">Time remaining </span>
      {label} <span className="text-sm font-sans text-text-dim">LEFT</span>
    </p>
  );
}
