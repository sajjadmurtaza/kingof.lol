import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export const VISITOR_COOKIE_NAME = "ko_vid";

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 400; // ~400 days

function visitorSecret(): string {
  const secret = process.env.VISITOR_COOKIE_SECRET?.trim();
  if (!secret) {
    throw new Error("VISITOR_COOKIE_SECRET is not set");
  }
  return secret;
}

export function signVisitorId(visitorId: string): string {
  const sig = createHmac("sha256", visitorSecret()).update(visitorId).digest("base64url");
  return `${visitorId}.${sig}`;
}

export function verifyVisitorToken(token: string): string | null {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0 || token.indexOf(".", dot + 1) !== -1) return null;

  const visitorId = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!visitorId || !sig) return null;

  const expected = createHmac("sha256", visitorSecret()).update(visitorId).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  if (!timingSafeEqual(a, b)) return null;
  return visitorId;
}

export function parseVisitorCookie(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const name = trimmed.slice(0, eq).trim();
    if (name === VISITOR_COOKIE_NAME) {
      return trimmed.slice(eq + 1).trim() || null;
    }
  }
  return null;
}

function buildSetCookie(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${VISITOR_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE_SECONDS}${secure}`;
}

/**
 * Resolve anonymous visitor from Cookie header.
 * Returns a new signed Set-Cookie when missing/invalid.
 */
export function issueVisitorId(cookieHeader: string | null): {
  visitorId: string;
  setCookie: string | null;
} {
  const raw = parseVisitorCookie(cookieHeader);
  if (raw) {
    const existing = verifyVisitorToken(raw);
    if (existing) {
      return { visitorId: existing, setCookie: null };
    }
  }

  const visitorId = randomUUID();
  const token = signVisitorId(visitorId);
  return { visitorId, setCookie: buildSetCookie(token) };
}
