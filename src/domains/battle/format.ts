/**
 * Pure presentational helpers for Crown Battle UI.
 */

export type BattleShareOutcome = "live" | "defended" | "dethroned";

/** OG / share label from battle status + winner. */
export function battleShareOutcome(
  status: string,
  winnerProductId: string | null,
  kingProductId: string,
): BattleShareOutcome {
  if (status === "completed" && winnerProductId) {
    return winnerProductId === kingProductId ? "defended" : "dethroned";
  }
  if (status === "live" || status === "scheduled") {
    return "live";
  }
  return "live";
}

/** Vote totals are public after the battle completes (results revealed). */
export function battleVotesRevealed(status: string): boolean {
  return status === "completed";
}

export function formatCountdown(endsAt: Date, now: Date = new Date()): string {
  const ms = Math.max(0, endsAt.getTime() - now.getTime());
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, "0")).join(":");
}

export function votePercents(
  validKingVotes: number,
  validChallengerVotes: number,
  reveal: boolean,
): { king: number; challenger: number } | null {
  if (!reveal) return null;
  const total = validKingVotes + validChallengerVotes;
  if (total === 0) return { king: 50, challenger: 50 };
  const king = Math.round((validKingVotes / total) * 100);
  return { king, challenger: 100 - king };
}

/** Whole calendar-ish days held; day 1 starts immediately. */
export function reignDayCount(startedAt: Date, now: Date = new Date()): number {
  const ms = Math.max(0, now.getTime() - startedAt.getTime());
  return Math.max(1, Math.floor(ms / (24 * 60 * 60 * 1000)) || 1);
}

export const VOTED_COOKIE_NAME = "ko_voted";

export function hasVisitorVotedCookie(cookieHeader: string | null, battleId: string): boolean {
  if (!cookieHeader) return false;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    if (trimmed.slice(0, eq).trim() !== VOTED_COOKIE_NAME) continue;
    const value = trimmed.slice(eq + 1).trim();
    return value.split(",").includes(battleId);
  }
  return false;
}

export function appendVotedBattleCookie(
  existingCookieHeader: string | null,
  battleId: string,
): string {
  const current = (() => {
    if (!existingCookieHeader) return [] as string[];
    const parts = existingCookieHeader.split(";");
    for (const part of parts) {
      const trimmed = part.trim();
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      if (trimmed.slice(0, eq).trim() !== VOTED_COOKIE_NAME) continue;
      return trimmed
        .slice(eq + 1)
        .trim()
        .split(",")
        .filter(Boolean);
    }
    return [] as string[];
  })();

  if (!current.includes(battleId)) current.push(battleId);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${VOTED_COOKIE_NAME}=${current.join(",")}; Path=/; SameSite=Lax; Max-Age=${60 * 60 * 24 * 2}${secure}`;
}
