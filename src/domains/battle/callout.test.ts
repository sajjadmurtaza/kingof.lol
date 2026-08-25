import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockDb } from "../../../tests/helpers/mock-db";
import {
  adminVerifyCallout,
  buildCalloutToken,
  buildKingDefenseShareText,
  createSocialCallout,
  verifyCalloutWithProvider,
} from "./callout";
import { createMockSocialProvider } from "./social-provider.mock";

const mock = createMockDb();

beforeEach(() => {
  mock.reset();
});

describe("createSocialCallout", () => {
  it("creates a callout with generated text and token", async () => {
    mock.enqueue([{ id: "p1", name: "Windsurf", xHandle: "windsurf_ai" }]);
    mock.enqueue([{ id: "c1" }]);

    const result = await createSocialCallout({
      db: mock.db as never,
      productId: "p1",
      siteOrigin: "https://kingof.lol",
    });

    expect(result.status).toBe("created");
    if (result.status === "created") {
      expect(result.verificationToken.startsWith("ko_callout_")).toBe(true);
      expect(result.generatedText).toContain("Windsurf");
      expect(result.challengePath).toContain(result.verificationToken);
    }
  });

  it("rejects missing product / insert failure", async () => {
    mock.enqueue([]);
    expect(await createSocialCallout({ db: mock.db as never, productId: "x" })).toMatchObject({
      reason: "product_not_found",
    });

    mock.enqueue([{ id: "p1", name: "X", xHandle: null }]);
    mock.enqueue([]);
    expect(await createSocialCallout({ db: mock.db as never, productId: "p1" })).toMatchObject({
      reason: "insert_failed",
    });
  });
});

describe("verifyCalloutWithProvider", () => {
  it("verifies via mock provider and activates candidate with linked battle", async () => {
    mock.enqueue([
      {
        id: "c1",
        productId: "p1",
        verificationStatus: "pending",
        verificationToken: "ko_callout_abc",
      },
    ]);
    mock.enqueue([{ xHandle: "windsurf_ai" }]);
    mock.enqueue([
      { id: "w1", targetBattleId: "b1" },
      { id: "w2", targetBattleId: null },
    ]);

    const result = await verifyCalloutWithProvider({
      db: mock.db as never,
      verificationToken: "ko_callout_abc",
      provider: createMockSocialProvider({ forceVerify: true }),
      now: new Date("2026-08-25T12:00:00Z"),
    });

    expect(result).toEqual({ status: "verified", calloutId: "c1", mode: "provider" });
  });

  it("rejects unknown / provider miss / invalid shape", async () => {
    mock.enqueue([]);
    expect(
      await verifyCalloutWithProvider({
        db: mock.db as never,
        verificationToken: "missing",
      }),
    ).toMatchObject({ reason: "callout_not_found" });

    mock.enqueue([
      {
        id: "c1",
        productId: "p1",
        verificationStatus: "pending",
        verificationToken: "ko_callout_abc",
      },
    ]);
    mock.enqueue([{ xHandle: null }]);
    expect(
      await verifyCalloutWithProvider({
        db: mock.db as never,
        verificationToken: "ko_callout_abc",
        provider: createMockSocialProvider({ forceVerify: false }),
      }),
    ).toMatchObject({ reason: "callout_not_found_on_provider" });

    mock.enqueue([
      {
        id: "c1",
        productId: "p1",
        verificationStatus: "pending",
        verificationToken: "bad_token",
      },
    ]);
    mock.enqueue([{ xHandle: null }]);
    expect(
      await verifyCalloutWithProvider({
        db: mock.db as never,
        verificationToken: "bad_token",
        provider: createMockSocialProvider({ forceVerify: true }),
      }),
    ).toMatchObject({ reason: "invalid_token_shape" });
  });

  it("is idempotent when already verified", async () => {
    mock.enqueue([
      {
        id: "c1",
        productId: "p1",
        verificationStatus: "verified",
        verificationToken: "ko_callout_abc",
      },
    ]);
    expect(
      await verifyCalloutWithProvider({
        db: mock.db as never,
        verificationToken: "ko_callout_abc",
      }),
    ).toEqual({ status: "verified", calloutId: "c1", mode: "provider" });
  });
});

describe("adminVerifyCallout", () => {
  it("manual verifies with audit and activates", async () => {
    mock.enqueue([
      {
        id: "c1",
        productId: "p1",
        verificationStatus: "pending",
      },
    ]);
    mock.enqueue([]); // no windows

    const result = await adminVerifyCallout({
      db: mock.db as never,
      verificationToken: "ko_callout_abc",
      actor: "admin",
      reason: "screenshot",
      now: new Date("2026-08-25T12:00:00Z"),
    });

    expect(result).toEqual({ status: "verified", calloutId: "c1", mode: "manual" });
  });

  it("rejects missing callout", async () => {
    mock.enqueue([]);
    expect(
      await adminVerifyCallout({
        db: mock.db as never,
        verificationToken: "x",
        actor: "admin",
      }),
    ).toMatchObject({ reason: "callout_not_found" });
  });
});

describe("helpers", () => {
  it("builds tokens and defense share text", () => {
    expect(buildCalloutToken().startsWith("ko_callout_")).toBe(true);
    expect(
      buildKingDefenseShareText({
        kingName: "Cursor",
        challengerName: "Windsurf",
        kingdomName: "King of AI Coding",
        battleUrl: "https://kingof.lol/en",
      }),
    ).toContain("Cursor");
  });

  it("uses default social provider and callout site origin", async () => {
    const { getSocialProvider } = await import("./callout");
    const { createMockSocialProvider } = await import("./social-provider.mock");
    expect(createMockSocialProvider().name).toBe("mock");
    vi.stubEnv("FEATURE_X_CALLOUT_LIVE", "0");
    expect(getSocialProvider().name).toBe("mock");
    vi.stubEnv("FEATURE_X_CALLOUT_LIVE", "1");
    expect(getSocialProvider().name).toBe("mock");
    vi.unstubAllEnvs();

    mock.enqueue([{ id: "p1", name: "X", xHandle: null }]);
    mock.enqueue([{ id: "c1" }]);
    const created = await createSocialCallout({
      db: mock.db as never,
      productId: "p1",
      battleId: null,
      siteOrigin: "https://kingof.lol/",
    });
    expect(created.status).toBe("created");

    mock.enqueue([
      {
        id: "c1",
        productId: "p1",
        verificationStatus: "pending",
      },
    ]);
    mock.enqueue([]);
    expect(
      (
        await adminVerifyCallout({
          db: mock.db as never,
          verificationToken: "ko_callout_x",
          actor: "admin",
        })
      ).status,
    ).toBe("verified");
  });
});
