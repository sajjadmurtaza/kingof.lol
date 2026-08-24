"use client";

import type { ReactNode } from "react";

/** Post-vote confirmation panel shown after a Crown Vote is accepted or already cast. */
export function AfterVote({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-lg)] border border-border bg-bg-card/80 p-4 text-center">
      <p className="text-sm font-semibold text-success">{message}</p>
      {children}
    </div>
  );
}
