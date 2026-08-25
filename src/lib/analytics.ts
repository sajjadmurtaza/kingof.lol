/** GA / analytics event names for Crown Battle (no PII). */

export const CrownAnalyticsEvents = {
  voteSuccess: "vote_success",
  voteDuplicate: "vote_duplicate",
  challengerSupportSuccess: "challenger_support_success",
  battleCompleted: "battle_completed",
  defense: "defense",
  dethroned: "dethroned",
} as const;

export type CrownAnalyticsEvent = (typeof CrownAnalyticsEvents)[keyof typeof CrownAnalyticsEvents];

export function trackCrownEvent(
  event: CrownAnalyticsEvent,
  params?: Record<string, string | number | boolean>,
): void {
  if (typeof window === "undefined") return;
  const w = window as Window & { gtag?: (...args: unknown[]) => void };
  if (typeof w.gtag !== "function") return;
  // Never send PII / secrets / visitor ids
  const safe: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(params ?? {})) {
    if (/email|ip|cookie|token|secret|visitor/i.test(k)) continue;
    safe[k] = v;
  }
  w.gtag("event", event, safe);
}
