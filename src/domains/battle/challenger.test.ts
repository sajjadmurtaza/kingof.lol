import { beforeEach, describe, expect, it } from "vitest";
import { createMockDb } from "../../../tests/helpers/mock-db";
import {
  advanceActivationTimeout,
  processDueChallengerWindows,
  selectTopChallenger,
  supportChallenger,
} from "./challenger";

const mock = createMockDb();
const now = new Date("2026-08-25T12:00:00Z");

beforeEach(() => {
  mock.reset();
});

describe("supportChallenger", () => {
  it("accepts one support for an eligible candidate", async () => {
    mock.enqueue([
      {
        id: "w1",
        status: "open",
        kingdomId: "k1",
        opensAt: new Date(Date.now() - 60_000),
        closesAt: new Date(Date.now() + 60 * 60_000),
      },
    ]);
    mock.enqueue([{ currentKingProductId: "king" }]);
    mock.enqueue([{ id: "c1", status: "eligible", supportCount: 2 }]);
    mock.enqueue([]); // no existing support
    mock.enqueue([{ id: "s1" }]); // insert

    const result = await supportChallenger({
      db: mock.db as never,
      windowId: "w1",
      productId: "p-chal",
      visitorId: "v1",
    });

    expect(result).toEqual({
      status: "accepted",
      visitorId: "v1",
      windowId: "w1",
      productId: "p-chal",
      supportCount: 3,
    });
  });

  it("rejects supporting the current King", async () => {
    mock.enqueue([
      {
        id: "w1",
        status: "open",
        kingdomId: "k1",
        opensAt: new Date("2026-08-24T00:00:00Z"),
        closesAt: new Date("2026-08-25T18:00:00Z"),
      },
    ]);
    mock.enqueue([{ currentKingProductId: "king" }]);

    const result = await supportChallenger({
      db: mock.db as never,
      windowId: "w1",
      productId: "king",
      visitorId: "v1",
      now,
    });

    expect(result).toMatchObject({ status: "rejected", reason: "cannot_support_king" });
  });

  it("rejects duplicate visitor support", async () => {
    mock.enqueue([
      {
        id: "w1",
        status: "open",
        kingdomId: "k1",
        opensAt: new Date("2026-08-24T00:00:00Z"),
        closesAt: new Date("2026-08-25T18:00:00Z"),
      },
    ]);
    mock.enqueue([{ currentKingProductId: "king" }]);
    mock.enqueue([{ id: "c1", status: "eligible", supportCount: 1 }]);
    mock.enqueue([{ id: "s-existing" }]);

    const result = await supportChallenger({
      db: mock.db as never,
      windowId: "w1",
      productId: "p1",
      visitorId: "v1",
      now,
    });

    expect(result).toEqual({ status: "duplicate", visitorId: "v1" });
  });

  it("rejects when window missing, closed, or out of time", async () => {
    mock.enqueue([]);
    expect(
      await supportChallenger({
        db: mock.db as never,
        windowId: "missing",
        productId: "p1",
        visitorId: "v1",
        now,
      }),
    ).toMatchObject({ reason: "window_not_found" });

    mock.enqueue([
      {
        id: "w1",
        status: "closed",
        kingdomId: "k1",
        opensAt: new Date("2026-08-24T00:00:00Z"),
        closesAt: new Date("2026-08-25T18:00:00Z"),
      },
    ]);
    expect(
      await supportChallenger({
        db: mock.db as never,
        windowId: "w1",
        productId: "p1",
        visitorId: "v1",
        now,
      }),
    ).toMatchObject({ reason: "window_not_open" });

    mock.enqueue([
      {
        id: "w1",
        status: "open",
        kingdomId: "k1",
        opensAt: new Date("2026-08-24T00:00:00Z"),
        closesAt: new Date("2026-08-25T10:00:00Z"),
      },
    ]);
    expect(
      await supportChallenger({
        db: mock.db as never,
        windowId: "w1",
        productId: "p1",
        visitorId: "v1",
        now,
      }),
    ).toMatchObject({ reason: "window_closed" });
  });

  it("rejects ineligible candidates and concurrent duplicate inserts", async () => {
    mock.enqueue([
      {
        id: "w1",
        status: "open",
        kingdomId: "k1",
        opensAt: new Date("2026-08-24T00:00:00Z"),
        closesAt: new Date("2026-08-25T18:00:00Z"),
      },
    ]);
    mock.enqueue([{ currentKingProductId: null }]);
    mock.enqueue([]);
    expect(
      await supportChallenger({
        db: mock.db as never,
        windowId: "w1",
        productId: "p1",
        visitorId: "v1",
        now,
      }),
    ).toMatchObject({ reason: "candidate_not_eligible" });

    mock.enqueue([
      {
        id: "w1",
        status: "open",
        kingdomId: "k1",
        opensAt: new Date("2026-08-24T00:00:00Z"),
        closesAt: new Date("2026-08-25T18:00:00Z"),
      },
    ]);
    mock.enqueue([{ currentKingProductId: "king" }]);
    mock.enqueue([{ id: "c1", status: "eligible", supportCount: 0 }]);
    mock.enqueue([]);
    mock.enqueue([]); // conflict returning empty
    expect(
      await supportChallenger({
        db: mock.db as never,
        windowId: "w1",
        productId: "p1",
        visitorId: "v1",
        now,
      }),
    ).toEqual({ status: "duplicate", visitorId: "v1" });
  });
});

describe("selectTopChallenger", () => {
  it("selects the top eligible candidate and closes the window", async () => {
    mock.enqueue([{ id: "w1", status: "open", selectedProductId: null }]);
    mock.enqueue([{ id: "c1", productId: "p-top", supportCount: 5, sortOrder: 0 }]);

    const result = await selectTopChallenger({
      db: mock.db as never,
      windowId: "w1",
      now,
      activationHours: 3,
    });

    expect(result.status).toBe("selected");
    if (result.status === "selected") {
      expect(result.productId).toBe("p-top");
      expect(result.activationDeadlineAt.toISOString()).toBe("2026-08-25T15:00:00.000Z");
    }
  });

  it("selects from selecting status using default now/hours", async () => {
    mock.enqueue([{ id: "w1", status: "selecting", selectedProductId: null }]);
    mock.enqueue([{ id: "c1", productId: "p-top", supportCount: 1, sortOrder: 0 }]);

    const result = await selectTopChallenger({
      db: mock.db as never,
      windowId: "w1",
    });

    expect(result.status).toBe("selected");
  });

  it("is idempotent when already closed", async () => {
    mock.enqueue([{ id: "w1", status: "closed", selectedProductId: "p1" }]);
    const result = await selectTopChallenger({ db: mock.db as never, windowId: "w1", now });
    expect(result).toEqual({ status: "already_closed", windowId: "w1", productId: "p1" });
  });

  it("rejects missing window and empty candidate list", async () => {
    mock.enqueue([]);
    expect(
      await selectTopChallenger({ db: mock.db as never, windowId: "missing", now }),
    ).toMatchObject({ reason: "window_not_found" });

    mock.enqueue([{ id: "w1", status: "open", selectedProductId: null }]);
    mock.enqueue([]);
    expect(await selectTopChallenger({ db: mock.db as never, windowId: "w1", now })).toMatchObject({
      reason: "no_eligible_candidates",
    });
  });
});

describe("advanceActivationTimeout", () => {
  it("expires timed-out selection and advances to the next candidate", async () => {
    mock.enqueue([
      {
        id: "w1",
        status: "closed",
        selectedProductId: "p1",
        activationDeadlineAt: new Date("2026-08-25T11:00:00Z"),
      },
    ]);
    mock.enqueue([{ id: "c1", productId: "p1", status: "awaiting_callout" }]);
    mock.enqueue([{ id: "c2", productId: "p2" }]);

    const result = await advanceActivationTimeout({
      db: mock.db as never,
      windowId: "w1",
      now,
      activationHours: 3,
    });

    expect(result).toMatchObject({
      status: "advanced",
      expiredProductId: "p1",
      nextProductId: "p2",
    });
  });

  it("completes the window when no candidates remain", async () => {
    mock.enqueue([
      {
        id: "w1",
        status: "closed",
        selectedProductId: "p1",
        activationDeadlineAt: new Date(Date.now() - 60_000),
      },
    ]);
    mock.enqueue([{ id: "c1", productId: "p1", status: "awaiting_callout" }]);
    mock.enqueue([]);

    const result = await advanceActivationTimeout({
      db: mock.db as never,
      windowId: "w1",
    });

    expect(result).toEqual({
      status: "completed",
      windowId: "w1",
      reason: "no_more_candidates",
    });
  });

  it("noops when deadline not reached or already activated", async () => {
    mock.enqueue([
      {
        id: "w1",
        status: "closed",
        selectedProductId: "p1",
        activationDeadlineAt: new Date("2026-08-25T18:00:00Z"),
      },
    ]);
    expect(
      await advanceActivationTimeout({ db: mock.db as never, windowId: "w1", now }),
    ).toMatchObject({ reason: "deadline_not_reached" });

    mock.enqueue([
      {
        id: "w1",
        status: "open",
        selectedProductId: null,
        activationDeadlineAt: null,
      },
    ]);
    expect(
      await advanceActivationTimeout({ db: mock.db as never, windowId: "w1", now }),
    ).toMatchObject({ reason: "not_awaiting_activation" });

    mock.enqueue([]);
    expect(
      await advanceActivationTimeout({ db: mock.db as never, windowId: "missing", now }),
    ).toMatchObject({ reason: "window_not_found" });

    mock.enqueue([
      {
        id: "w1",
        status: "closed",
        selectedProductId: "p1",
        activationDeadlineAt: new Date("2026-08-25T11:00:00Z"),
      },
    ]);
    mock.enqueue([{ id: "c1", productId: "p1", status: "activated" }]);
    expect(
      await advanceActivationTimeout({ db: mock.db as never, windowId: "w1", now }),
    ).toMatchObject({ reason: "already_activated" });

    mock.enqueue([
      {
        id: "w1",
        status: "closed",
        selectedProductId: "p1",
        activationDeadlineAt: new Date("2026-08-25T11:00:00Z"),
      },
    ]);
    mock.enqueue([]);
    expect(
      await advanceActivationTimeout({ db: mock.db as never, windowId: "w1", now }),
    ).toMatchObject({ reason: "selected_candidate_missing" });
  });
});

describe("processDueChallengerWindows", () => {
  it("closes due open windows and advances timed-out activations", async () => {
    mock.enqueue([{ id: "w-open" }]);
    mock.enqueue([{ closesAt: new Date("2026-08-25T11:00:00Z") }]);
    mock.enqueue([{ id: "w-open", status: "open", selectedProductId: null }]);
    mock.enqueue([{ id: "c1", productId: "p1", supportCount: 1, sortOrder: 0 }]);
    mock.enqueue([{ id: "w-closed" }]);
    mock.enqueue([
      {
        id: "w-closed",
        status: "closed",
        selectedProductId: "p-old",
        activationDeadlineAt: new Date("2026-08-25T11:00:00Z"),
      },
    ]);
    mock.enqueue([{ id: "c-old", productId: "p-old", status: "awaiting_callout" }]);
    mock.enqueue([{ id: "c-next", productId: "p-next" }]);

    const summary = await processDueChallengerWindows(mock.db as never, now);
    expect(summary.closed).toBe(1);
    expect(summary.advanced).toBe(1);
    expect(summary.results).toHaveLength(2);
  });

  it("skips open windows that have not closed yet", async () => {
    mock.enqueue([{ id: "w-open" }]);
    mock.enqueue([{ closesAt: new Date("2026-08-25T18:00:00Z") }]);
    mock.enqueue([]);

    const summary = await processDueChallengerWindows(mock.db as never, now);
    expect(summary).toEqual({ closed: 0, advanced: 0, results: [] });
  });

  it("skips missing closesAt rows and non-selected close results", async () => {
    mock.enqueue([{ id: "w-missing" }, { id: "w-empty" }]);
    mock.enqueue([]); // full missing for first
    mock.enqueue([{ closesAt: new Date("2026-08-25T11:00:00Z") }]);
    mock.enqueue([{ id: "w-empty", status: "open", selectedProductId: null }]);
    mock.enqueue([]); // no candidates → rejected
    mock.enqueue([{ id: "w-closed" }]);
    mock.enqueue([
      {
        id: "w-closed",
        status: "closed",
        selectedProductId: "p1",
        activationDeadlineAt: new Date("2026-08-25T18:00:00Z"),
      },
    ]); // advance noop deadline

    const summary = await processDueChallengerWindows(mock.db as never, now);
    expect(summary.closed).toBe(0);
    expect(summary.advanced).toBe(0);
    expect(summary.results.length).toBeGreaterThanOrEqual(1);
  });
});
