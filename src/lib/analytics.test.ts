import { afterEach, describe, expect, it, vi } from "vitest";
import { CrownAnalyticsEvents, trackCrownEvent } from "./analytics";

describe("trackCrownEvent", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("no-ops on server", () => {
    expect(() => trackCrownEvent(CrownAnalyticsEvents.voteSuccess)).not.toThrow();
  });

  it("forwards safe params to gtag and strips PII keys", () => {
    const gtag = vi.fn();
    vi.stubGlobal("window", { gtag });
    trackCrownEvent(CrownAnalyticsEvents.voteSuccess, {
      battleSlug: "a-vs-b",
      visitorId: "secret",
      email: "x@y.z",
    });
    expect(gtag).toHaveBeenCalledWith("event", "vote_success", { battleSlug: "a-vs-b" });
  });

  it("handles missing params and missing window", () => {
    const gtag = vi.fn();
    vi.stubGlobal("window", { gtag });
    trackCrownEvent(CrownAnalyticsEvents.dethroned);
    expect(gtag).toHaveBeenCalledWith("event", "dethroned", {});

    const previous = globalThis.window;
    // @ts-expect-error intentional
    delete globalThis.window;
    expect(() => trackCrownEvent(CrownAnalyticsEvents.battleCompleted)).not.toThrow();
    globalThis.window = previous;
  });

  it("no-ops when gtag missing", () => {
    vi.stubGlobal("window", {});
    expect(() => trackCrownEvent(CrownAnalyticsEvents.defense)).not.toThrow();
  });
});
