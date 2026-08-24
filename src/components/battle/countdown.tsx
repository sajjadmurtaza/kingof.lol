"use client";

import { useEffect, useState } from "react";
import { formatCountdown } from "@/domains/battle/format";

export function BattleCountdown({ endsAtIso }: { endsAtIso: string | null }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!endsAtIso) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const intervalMs = reduced ? 1000 : 250;
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [endsAtIso]);

  if (!endsAtIso) {
    return (
      <p className="text-center text-sm tabular-nums text-text-dim" aria-live="off">
        —:—:—
      </p>
    );
  }

  const label = formatCountdown(new Date(endsAtIso), now);

  return (
    <p
      className="text-center font-mono text-lg tabular-nums tracking-wide text-gold sm:text-xl"
      aria-live="off"
      title="Time remaining"
    >
      <span className="sr-only">Time remaining </span>
      {label} <span className="text-sm font-sans text-text-dim">LEFT</span>
    </p>
  );
}
