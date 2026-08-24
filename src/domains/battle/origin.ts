import { getSiteUrl } from "@/lib/site-url";

export type VoteOriginResult = { ok: true } | { ok: false; reason: "origin_not_allowed" };

type HeaderSource = { headers: { get(name: string): string | null } };

/**
 * Soft CSRF guard for cookie-authenticated votes.
 * Missing Origin is allowed (direct API / curl) — competition rules still enforced server-side.
 * Mismatched Origin is rejected so cross-site pages cannot POST votes with the user's cookie.
 */
export function assertVoteOriginAllowed(request: HeaderSource): VoteOriginResult {
  const origin = request.headers.get("origin");
  if (!origin) {
    return { ok: true };
  }

  try {
    const requestOrigin = new URL(origin).origin;
    const siteOrigin = new URL(getSiteUrl()).origin;
    if (requestOrigin !== siteOrigin) {
      return { ok: false, reason: "origin_not_allowed" };
    }
  } catch {
    return { ok: false, reason: "origin_not_allowed" };
  }

  return { ok: true };
}
