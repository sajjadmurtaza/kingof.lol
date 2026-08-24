import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  issueVisitorId,
  parseVisitorCookie,
  signVisitorId,
  verifyVisitorToken,
  VISITOR_COOKIE_NAME,
} from "./visitor";

describe("visitor identity", () => {
  beforeEach(() => {
    vi.stubEnv("VISITOR_COOKIE_SECRET", "test-visitor-secret-at-least-32-chars!!");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("issues a new visitor id when no cookie is present", () => {
    const { visitorId, setCookie } = issueVisitorId(null);
    expect(visitorId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(setCookie).toContain(`${VISITOR_COOKIE_NAME}=`);
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    expect(setCookie).toContain("Path=/");
  });

  it("reuses a valid signed cookie visitor id", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const token = signVisitorId(id);
    const { visitorId, setCookie } = issueVisitorId(`${VISITOR_COOKIE_NAME}=${token}`);
    expect(visitorId).toBe(id);
    expect(setCookie).toBeNull();
  });

  it("rejects tampered tokens and issues a new id", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const token = signVisitorId(id);
    const tampered = token.slice(0, -2) + "aa";
    const { visitorId, setCookie } = issueVisitorId(`${VISITOR_COOKIE_NAME}=${tampered}`);
    expect(visitorId).not.toBe(id);
    expect(setCookie).toContain(`${VISITOR_COOKIE_NAME}=`);
  });

  it("verifyVisitorToken returns null for malformed input", () => {
    expect(verifyVisitorToken("")).toBeNull();
    expect(verifyVisitorToken("no-dot")).toBeNull();
    expect(verifyVisitorToken("a.b.c")).toBeNull();
    expect(verifyVisitorToken(".onlysig")).toBeNull();
    expect(verifyVisitorToken("idonly.")).toBeNull();
  });

  it("parseVisitorCookie extracts the ko_vid value", () => {
    expect(parseVisitorCookie("a=1; ko_vid=abc.def; b=2")).toBe("abc.def");
    expect(parseVisitorCookie(null)).toBeNull();
    expect(parseVisitorCookie("other=1")).toBeNull();
  });

  it("rejects tokens with unequal signature length", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const token = signVisitorId(id);
    const [vid] = token.split(".");
    expect(verifyVisitorToken(`${vid}.ab`)).toBeNull();
  });

  it("skips malformed cookie pairs and empty ko_vid values", () => {
    expect(parseVisitorCookie("=novalue; ko_vid=; other=1")).toBeNull();
    expect(parseVisitorCookie("plain; ko_vid=good.token")).toBe("good.token");
  });

  it("sets Secure on the cookie in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const { setCookie } = issueVisitorId(null);
    expect(setCookie).toContain("Secure");
  });

  it("throws when VISITOR_COOKIE_SECRET is missing", () => {
    vi.stubEnv("VISITOR_COOKIE_SECRET", "");
    expect(() => signVisitorId("11111111-1111-4111-8111-111111111111")).toThrow(
      /VISITOR_COOKIE_SECRET/,
    );
  });
});
