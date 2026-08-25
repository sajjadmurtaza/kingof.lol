import { describe, it, expect } from "vitest";
import {
  formatCountdown,
  votePercents,
  reignDayCount,
  hasVisitorVotedCookie,
  appendVotedBattleCookie,
  battleShareOutcome,
  battleVotesRevealed,
} from "./format";

describe("battleShareOutcome", () => {
  it("returns defended when the king wins a completed battle", () => {
    expect(battleShareOutcome("completed", "king-1", "king-1")).toBe("defended");
  });

  it("returns dethroned when the challenger wins", () => {
    expect(battleShareOutcome("completed", "chal-1", "king-1")).toBe("dethroned");
  });

  it("returns live for live or scheduled battles", () => {
    expect(battleShareOutcome("live", null, "king-1")).toBe("live");
    expect(battleShareOutcome("scheduled", null, "king-1")).toBe("live");
  });

  it("falls back to live for other statuses", () => {
    expect(battleShareOutcome("draft", null, "king-1")).toBe("live");
    expect(battleShareOutcome("completed", null, "king-1")).toBe("live");
  });
});

describe("battleVotesRevealed", () => {
  it("reveals votes only when the battle is completed", () => {
    expect(battleVotesRevealed("completed")).toBe(true);
    expect(battleVotesRevealed("live")).toBe(false);
  });
});

describe("formatCountdown", () => {
  it("formats remaining time as HH:MM:SS", () => {
    const now = new Date("2026-08-24T12:00:00.000Z");
    const ends = new Date("2026-08-24T14:05:07.000Z");
    expect(formatCountdown(ends, now)).toBe("02:05:07");
  });

  it("clamps at zero when the battle has ended", () => {
    const now = new Date("2026-08-24T15:00:00.000Z");
    const ends = new Date("2026-08-24T14:00:00.000Z");
    expect(formatCountdown(ends, now)).toBe("00:00:00");
  });
});

describe("votePercents", () => {
  it("returns null when results should stay hidden", () => {
    expect(votePercents(10, 5, false)).toBeNull();
  });

  it("splits 50/50 when there are no votes yet", () => {
    expect(votePercents(0, 0, true)).toEqual({ king: 50, challenger: 50 });
  });

  it("rounds percentages that sum to 100", () => {
    expect(votePercents(3, 1, true)).toEqual({ king: 75, challenger: 25 });
  });
});

describe("reignDayCount", () => {
  it("counts whole days since reign start (minimum 1)", () => {
    const started = new Date("2026-08-01T00:00:00.000Z");
    const now = new Date("2026-08-24T12:00:00.000Z");
    expect(reignDayCount(started, now)).toBe(23);
  });

  it("returns 1 on the first day", () => {
    const started = new Date("2026-08-24T10:00:00.000Z");
    const now = new Date("2026-08-24T18:00:00.000Z");
    expect(reignDayCount(started, now)).toBe(1);
  });
});

describe("hasVisitorVotedCookie", () => {
  it("detects a voted marker for a battle id", () => {
    expect(hasVisitorVotedCookie("ko_voted=battle-1,battle-2", "battle-1")).toBe(true);
    expect(hasVisitorVotedCookie("ko_voted=battle-2", "battle-1")).toBe(false);
    expect(hasVisitorVotedCookie(null, "battle-1")).toBe(false);
    expect(hasVisitorVotedCookie("plain; =novalue; other=1", "battle-1")).toBe(false);
  });
});

describe("appendVotedBattleCookie", () => {
  it("appends a battle id to the voted cookie", () => {
    expect(appendVotedBattleCookie(null, "battle-1")).toContain("ko_voted=battle-1");
    expect(appendVotedBattleCookie("ko_voted=battle-1", "battle-2")).toContain(
      "ko_voted=battle-1,battle-2",
    );
    expect(appendVotedBattleCookie("ko_voted=battle-1", "battle-1")).toContain("ko_voted=battle-1");
    expect(appendVotedBattleCookie("plain; =bad; other=1", "battle-9")).toContain(
      "ko_voted=battle-9",
    );
  });

  it("marks Secure in production", async () => {
    const { vi } = await import("vitest");
    vi.stubEnv("NODE_ENV", "production");
    expect(appendVotedBattleCookie(null, "b1")).toContain("Secure");
    vi.unstubAllEnvs();
  });
});
