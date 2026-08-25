"use client";

import { useState } from "react";

export function CalloutChallengeClient({
  token,
  initiallyVerified,
  labels,
  defenseShareText,
}: {
  token: string;
  initiallyVerified: boolean;
  labels: {
    verify: string;
    verified: string;
    failed: string;
    defenseShareLabel: string;
  };
  defenseShareText: string;
}) {
  const [verified, setVerified] = useState(initiallyVerified);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onVerify() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/callout/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ verificationToken: token }),
      });
      const body = (await res.json()) as { status?: string };
      if (!res.ok || body.status !== "verified") {
        setError(labels.failed);
        return;
      }
      setVerified(true);
    } catch {
      setError(labels.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {verified ? (
        <p className="text-sm font-semibold text-success">{labels.verified}</p>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={onVerify}
          className="min-h-11 rounded-[var(--radius)] bg-gold px-4 py-2 text-sm font-bold uppercase text-[color:var(--on-gold)] disabled:opacity-50"
        >
          {busy ? "…" : labels.verify}
        </button>
      )}
      {error && (
        <p className="text-sm text-danger" role="status">
          {error}
        </p>
      )}
      <div>
        <p className="text-xs font-semibold uppercase text-text-dim">{labels.defenseShareLabel}</p>
        <p className="mt-1 text-sm text-text-muted">{defenseShareText}</p>
      </div>
    </div>
  );
}
