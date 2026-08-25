import { beforeEach, describe, expect, it } from "vitest";
import { createMockDb } from "../../../tests/helpers/mock-db";
import {
  clearMemoryReportsForTests,
  createMockSafetyProvider,
  listMemoryReportsForTests,
  reportProduct,
} from "./safety";

const mock = createMockDb();

beforeEach(() => {
  mock.reset();
  clearMemoryReportsForTests();
});

describe("SafetyProvider mock", () => {
  it("clears and flags domains", async () => {
    expect((await createMockSafetyProvider().checkUrl("https://good.com")).status).toBe("clear");
    const provider = createMockSafetyProvider({ flagDomains: ["bad.example"] });
    expect(await provider.checkUrl("https://good.com")).toEqual({ status: "clear" });
    expect(await provider.checkUrl("https://www.bad.example/x")).toMatchObject({
      status: "flagged",
    });
    expect(await provider.checkUrl("not-a-url")).toMatchObject({ status: "error" });
  });
});

describe("reportProduct", () => {
  it("queues a valid report without auto-remove", async () => {
    mock.enqueue([{ id: "p1" }]);
    const result = await reportProduct({
      db: mock.db as never,
      productId: "p1",
      reason: "spam",
      visitorId: "v1",
    });
    expect(result).toEqual({ status: "accepted" });
    expect(listMemoryReportsForTests()).toHaveLength(1);
    expect(listMemoryReportsForTests()[0]?.outcome).toBe("queued");
  });

  it("rejects invalid reason and missing product", async () => {
    expect(
      await reportProduct({
        db: mock.db as never,
        productId: "p1",
        reason: "nope",
        visitorId: "v1",
      }),
    ).toMatchObject({ reason: "invalid_reason" });

    mock.enqueue([]);
    expect(
      await reportProduct({
        db: mock.db as never,
        productId: "missing",
        reason: "spam",
        visitorId: "v1",
      }),
    ).toMatchObject({ reason: "product_not_found" });
  });

  it("rejects when product lookup throws", async () => {
    mock.db.select.mockImplementationOnce(() => {
      throw new Error("db boom");
    });
    expect(
      await reportProduct({
        db: mock.db as never,
        productId: "p1",
        reason: "spam",
        visitorId: "v1",
      }),
    ).toMatchObject({ reason: "product_not_found" });
  });
});
