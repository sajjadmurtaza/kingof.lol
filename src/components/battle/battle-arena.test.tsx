import { describe, expect, it, vi, afterEach } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { BattleArena } from "@/components/battle/battle-arena";
import { renderWithIntl } from "../../../tests/helpers/render-intl";
import type { LiveBattleHomepage } from "@/domains/battle/queries";

const battle: LiveBattleHomepage = {
  battleId: "b1",
  battleSlug: "cursor-vs-windsurf",
  kingdomSlug: "ai-coding",
  kingdomName: "King of AI Coding",
  startsAt: new Date("2026-08-24T00:00:00Z"),
  endsAt: new Date("2026-08-25T00:00:00Z"),
  validKingVotes: 0,
  validChallengerVotes: 0,
  validVoteCount: 0,
  king: {
    id: "p-king",
    slug: "cursor",
    name: "Cursor",
    tagline: "AI editor",
    iconUrl: null,
    ogImageUrl: null,
    normalizedDomain: "cursor.com",
  },
  challenger: {
    id: "p-chal",
    slug: "windsurf",
    name: "Windsurf",
    tagline: "AI agent",
    iconUrl: null,
    ogImageUrl: null,
    normalizedDomain: "windsurf.com",
  },
  defenses: 2,
  reignStartedAt: new Date("2026-08-20T00:00:00Z"),
  challengerWindowId: null,
  candidates: [],
};

describe("BattleArena", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("renders ICU vote labels with product names (no FORMATTING_ERROR)", () => {
    renderWithIntl(<BattleArena battle={battle} initialRevealed={false} />);
    expect(screen.getByRole("button", { name: "Vote Cursor" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Vote Windsurf" })).toBeInTheDocument();
    expect(screen.getByText(/2 defenses/)).toBeInTheDocument();
  });

  it("records a vote and reveals percents", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          status: "accepted",
          summary: {
            validKingVotes: 1,
            validChallengerVotes: 0,
            validVoteCount: 1,
          },
        }),
      }),
    );

    renderWithIntl(<BattleArena battle={battle} initialRevealed={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Vote Cursor" }));

    await waitFor(() => {
      expect(screen.getByText(/Your vote counts/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/1 valid votes/)).toBeInTheDocument();
  });
});
