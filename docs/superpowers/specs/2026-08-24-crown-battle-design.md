# KINGOF Crown Battle — Design Spec (V1)

**Status:** Approved (amended 2026-08-24 — free competition, URL-first submit, SSRF, server-side security, progressive verification)  
**Date:** 2026-08-24  
**Source:** Master implementation prompt + hard pivot + free/submit/security amendments  
**Product line:** ONE CROWN. ONE FIGHT. EVERY DAY.  
**Final principle:** Easy to add. Hard to fake. Free to compete. Impossible to buy the Crown.  
**Security principle:** Do not hide the frontend from developers. Build the backend so there is nothing dangerous to discover.

---

## 1. Product decision (locked)

| Decision                         | Choice                                                                                                                  |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Relationship to Outbid/bid board | **Hard pivot** — Crown Battle is the product; bid ranking leaves the homepage                                           |
| Payments in V1                   | **None** for competition. Stripe/promo/bid credit code deprecated (redirects / dead-code removal later; never drive UX) |
| Competition price                | **100% free** to add, vote, and compete. Crown can never be bought                                                      |
| Kingdoms                         | **One:** King of AI Coding                                                                                              |
| Official votes                   | Crown Votes — one human ≈ one vote; no login                                                                            |
| Challenger qualification         | Community pick among 3–5 eligible products (Momentum **V2**)                                                            |
| Social                           | X Callout required to activate title fight; engagement → Momentum only in V2                                            |
| Tie                              | Incumbent King retains Crown                                                                                            |
| Frontend secrecy                 | **Rejected as security** — assume all client code/APIs are public                                                       |

---

## 2. Golden path (V1)

1. Land on homepage → see live battle (King vs Challenger) + free/no-pay messaging
2. Tap preferred product → vote accepted (no signup, no payment)
3. See result + reign/defenses
4. Optionally choose tomorrow’s challenger
5. Optionally share
6. Leave or explore Hall / product / battle pages

**Secondary path — add product:** paste URL → safe fetch → confirm → **ADD FOR FREE** → status `added` (not yet eligible).

**Click budget:** vote in one tap after landing. No onboarding modal, email, X connect, or payment before vote.

---

## 3. Mental models

| Model                   | Meaning                                                              |
| ----------------------- | -------------------------------------------------------------------- |
| Crown Votes             | Decide today’s winner. Start every battle at 0–0.                    |
| Next Challenger support | Separate from Crown Votes; picks who fights tomorrow.                |
| Callout                 | Public commitment that activates the scheduled battle (≠ ownership). |
| Domain verification     | Proof of control of the product/site.                                |
| Reign / Defense         | Persistent status until dethroned.                                   |
| Free competition        | Money never decides the winner.                                      |

Homepage must **not** explain Momentum math, fraud scores, or bid history.

---

## 4. Scope gate

### Build Now (V1)

**Competition core**

1. One Kingdom (`ai-coding`)
2. One King + one live Crown Battle / day
3. No-login voting + practical anti-abuse (server authoritative)
4. Reign + defense; idempotent finalize (tie → King)
5. After-vote reveal (default after vote)
6. 3–5 tomorrow candidates + one support / visitor / window
7. Domain ownership verification before official challenge
8. X Callout generation + verification adapter (mock + admin fallback); **Callout ≠ domain proof**
9. King Share Defense CTA
10. Shareable OG cards; basic Hall of Kings
11. Minimal admin (server-authorized token): verify callout, suspend, invalidate votes, force finalize + audit log
12. Analytics (no PII / secrets)
13. URL redirects from obsolete bid/discovery routes
14. Tests: vote, finalize, tie, challenger, callout mock, API direct-call safety

**Free + trust messaging**

15. Visible copy: 100% free / no bidding / no pay-to-win / Crown cannot be bought (home, vote, challenge, rules)
16. Precise badges only (Website active, Domain verified, Callout verified, Eligible, King, defenses) — never vague “Safe/Trusted” without a defined process

**URL-first submission + safety**

17. Paste URL → safe metadata fetch → user edit → **ADD FOR FREE** → `added`
18. Progressive verification UX (add free → verify to compete → Callout to activate)
19. SSRF hardening: DNS pin, per-hop redirects, size/timeout/content-type, sanitize metadata, image URL SSRF checks, rate limit preview
20. Duplicate domain detection + claim/verify flow (no uncontrolled duplicates)
21. Preserve original fetched metadata separately from user-edited display fields
22. Product status model: Added → Domain Verified → Eligible → Official Challenger → Callout Verified (+ Pending Review / Suspended / Removed)
23. Domain verification methods: DNS TXT and/or `/.well-known/kingof-verification.txt` and/or meta tag (unpredictable tokens)
24. Report product on public profiles (reasons + moderation queue; no auto-remove / anti-brigade)
25. Safety provider interface (mock + feature flag + admin review); do not auto-trust “reachable”
26. Metadata cache + rate-limited refresh (owner/admin)
27. Security DoD tests (§39): SSRF, XSS in metadata, no client Crown/Momentum/finalize, secrets not in client bundle

### Build Later (V2+)

- Momentum scoring, X engagement weighting, diminishing returns
- Multi-Kingdom, streak titles, embeddable badges, rich records
- Full tournament bootstrap UI (V1 seeds first King)
- CAPTCHA vendor (abstract path now)
- Image proxy/CDN cache pipeline
- Third-party malware/reputation APIs (live)
- Premium business tooling / analytics monetization (**never** affects Crown Votes, outcomes, eligibility, Momentum, defenses, reign)

### Reject

- Bid / outbid / pay-to-rank / pay for votes / buy Crown / buy challenger priority
- Signup before vote
- Right-click / F12 / DevTools / console / source-hiding “security”
- MAC address collection
- Equating “website reachable” with “trusted”
- Vague badges: “✓ Safe”, “✓ Trusted by KINGOF”, “✓ Legit company” without defined vetting
- Frontend as source of truth for any competition state

---

## 5. Free competition messaging (locked)

Communicate clearly in important flows:

| Surface       | Message                                                                                              |
| ------------- | ---------------------------------------------------------------------------------------------------- |
| Homepage      | ONE CROWN. ONE FIGHT. EVERY DAY. / The internet decides. / **100% free. No bidding. No pay-to-win.** |
| Challenge     | **Challenge the King — Free**                                                                        |
| Voting        | **No signup. No payment. One person, one vote.**                                                     |
| Rules / About | **The Crown can never be bought.** / **Money never decides the winner.**                             |

**Must never monetize:** votes, Crown ownership, battle outcome, challenger priority, official Momentum, defenses, reign length.

Future monetization (analytics, sponsorship, data, APIs, premium tooling) is allowed only if it **cannot** affect official competition results.

---

## 6. Phase A — Repository audit (concise)

### Stack (preserve)

- Next.js 16 App Router, React 19, TypeScript, Tailwind 4
- Drizzle + Neon Postgres (`src/db/schema.ts`)
- next-intl (10 locales), Vitest (100% coverage on `src/domains/**` + `src/lib/**`)
- Vercel crons, Sentry optional, GA + DataFast optional
- Resend email, Stripe (deprecate for V1 competition)

### Reuse for submit/SSRF

| Asset                        | Notes                                                            |
| ---------------------------- | ---------------------------------------------------------------- |
| `POST /api/products/preview` | URL-first fetch; harden before production trust                  |
| `src/lib/url.ts`             | `validateFetchUrl`, `isPrivateOrBlocked` — extend with DNS pin   |
| `metadata-parser.ts`         | Extract OG/title/favicon; add sanitize + priority rules          |
| `metadata-cache.ts`          | Keep; expose refresh_after / fetch status                        |
| `domains/clicks/tracking.ts` | `hashIp`, `isBot`, rate patterns for votes + preview rate limits |

### Bid-era fate

Leaderboard/payments/promo/discovery → remove from primary UX; 301 obsolete routes; strip bid CTAs from submit.

### Gaps vs this amendment

- DNS rebinding / per-hop redirect validation incomplete
- No product lifecycle statuses beyond `pending|approved|disabled`
- No domain verification flows
- No report-product
- No safety provider abstraction
- No client-bundle secret audit test

---

## 7. Domain model (V1 additions)

Existing battle tables (kingdoms, reigns, battles, votes, challenger_*, social_callouts, competition_events, admin_audits) plus:

- Extend / map `products.status` (or parallel `competition_status`) for lifecycle below
- `product_metadata_raw` or columns: original fetched JSON + user-edited display fields
- `product_reports` — reason, product, visitor/account, timestamps, outcome
- `product_verifications` — method (`dns_txt` | `meta_tag` | `well_known`), token hash, status, expires
- `safety_checks` — provider, result, checked_at (optional)

Battle statuses remain server-validated.  
**Do not** allow clients to set: Crown owner, vote validity, Momentum, eligibility, finalize, trusted flags.

---

## 8. Product lifecycle (locked)

| Status                | Meaning                        | Competes?    |
| --------------------- | ------------------------------ | ------------ |
| `added`               | Reachable site; metadata saved | No           |
| `pending_review`      | Needs moderation               | No           |
| `domain_verified`     | Ownership proven               | Not yet      |
| `eligible`            | Safety + Kingdom rules pass    | Shortlist OK |
| `official_challenger` | Selected for title shot        | Activation   |
| `callout_verified`    | Public Callout confirmed       | Battle OK    |
| `suspended`           | Cannot compete                 | No           |
| `removed`             | Policy/legal/security          | No           |

Optional internal: `trusted` reputation — **not** a public “Safe company” badge without process.

**Added ≠ Eligible.** Reachable ≠ trusted.

Progressive UX:

1. Add product — free (paste URL)
2. ✓ Website found
3. Verify ownership to challenge the Crown
4. Issue public Callout to activate the Battle

Labels:

- ✓ Domain ownership verified
- ✓ Public Callout verified

Domain verification and X Callout verification prove **different** things; require both for official Crown Battles where configured.

---

## 9. URL-first submission (locked)

### Input

User pastes public website URL only.

### Auto-extract (server)

URL, normalized domain, title, og:title, meta description, og:description, favicon, apple-touch-icon, og:image, twitter image, canonical, site name, language, social/X handle where discoverable, logo/icon candidates.

**Name priority:** `og:site_name` → `og:title` → `<title>` → hostname fallback.  
**Description:** `og:description` → `meta description` → safe fallback.  
**Image:** logo metadata → `og:image` → twitter image → favicon → generated initials/domain placeholder.

Missing OG fields must **not** block submission.

### UX

Fetch → preview (favicon, title, description, domain, suggested Kingdom) → user may edit name/description/image/Kingdom → **ADD FOR FREE**.  
Store **raw fetched** metadata separately from **display** fields for moderation.

### Existence check

Valid http(s), safe DNS, public response, not private/internal, content looks like a public webpage, redirect chain within limits. Reachable ≠ eligible.

### Duplicates

Normalize host, www, trailing slash, protocol. Same domain → show existing product; options: View / Claim / Verify. Moderator override for multi-product domains.

### Claiming / editing

- Unverified visitors cannot overwrite official fields.
- After domain verification: owner may edit display name, description, logo, social links, category suggestions (audited).
- Never editable by owners: battle history, votes, reigns, results, Momentum events, Crown status.

### Failure states

Invalid URL; unreachable; timeout; dangerous URL (generic error, no internal leak); metadata missing (fallbacks + editable); image fail (placeholder); duplicate (claim flow).

### Caching

Do not refetch on every page view. Cache `fetched_at`, refresh window, status, last success. Rate-limited owner/admin refresh; do not blindly overwrite curated fields.

---

## 10. SSRF, fetcher limits, sanitization, images (locked)

### Block

localhost, `127.0.0.0/8`, RFC1918, link-local, `169.254.169.254`, internal hostnames, reserved ranges, IPv6 loopback/ULA, `file://`, FTP/SMB, non-http(s), credentialed URLs.

### Require

Safe DNS resolve; reject private A/AAAA; revalidate each redirect hop; anti-rebinding; max redirects (e.g. 3); short connect/read timeouts; max body size; HTML content-type only for parse; safe UA; rate limits; no unlimited retries.

### Sanitize

All titles/descriptions/site names/OG fields/handles/URLs as untrusted text — no HTML/script/SVG/event-handler injection.

### Images

Validate scheme/URL/type/size; SSRF on image fetch; fallback initials/domain placeholder. V2: proxy/cache. UX never breaks on missing favicon.

### Tests (mandatory subset in V1)

localhost, private IPv4/IPv6, metadata IP, file://, credentials, too many redirects, redirect-to-private, oversized body, bad content-type, timeout, XSS in title/description, duplicate domain, missing OG fields, Unicode/IDN as feasible.

---

## 11. Safety, moderation, reports (locked)

- Risk-based: Pending Review when needed; do not auto-reject every small site; do not auto-trust famous domains.
- Safety signals (phishing, malware, impersonation, typo-squatting, etc.) via `SafetyProvider` (mock + flag + admin fallback).
- Every public product profile: **Report product** (scam, malware, impersonation, fake, spam, misleading, IP, prohibited, other).
- Reports do **not** auto-remove; thresholds + review; store reason, target, visitor id, time, abuse signals, outcome.

---

## 12. Domain ownership verification (locked)

Methods (at least one in V1):

1. DNS TXT: `kingof-verification=<token>`
2. Meta: `<meta name="kingof-verification" content="<token}">`
3. File: `/.well-known/kingof-verification.txt`

Tokens unpredictable; expire/rotate; never expose privileged secrets. Server verifies.

---

## 13. Voting & server authority (locked)

- Promise: No signup. One person. One vote. No payment.
- Implementation: signed `ko_vid`, secure cookie, IP/network signals, rate limits, behavior, optional CAPTCHA later.
- Not one IP = one person. **No MAC addresses.**
- Public APIs safe when called directly: battle live, product in battle, window valid, visitor, duplicates, rate limits, not finalized.
- Do not trust disabled buttons, hidden fields, or JS-only guards.
- Fraud formulas stay server-side; UI shows generic messages only.

---

## 14. Admin & secrets (locked)

- Admin routes: real server auth (token/session); no security via obscurity.
- Audit sensitive actions.
- Never ship secrets in client bundles / public `NEXT_PUBLIC_*` misuse.
- Build/static check: secrets absent from client assets (V1 smoke).

---

## 15. Security definition of done (gate)

Not complete until:

- [ ] Arbitrary URLs cannot hit internal infrastructure
- [ ] Metadata cannot cause XSS
- [ ] Image fetches cannot SSRF
- [ ] Duplicates handled; ownership verifiable
- [ ] Scam reporting + moderation path exists
- [ ] Frontend inspection does not compromise competition integrity
- [ ] Public APIs safe when manually invoked
- [ ] Secrets server-side only
- [ ] Admin authorized + audited
- [ ] No right-click/DevTools blocking as security
- [ ] Voting / Crown transfer / Momentum server-authoritative

---

## 16. Voting / cycle / finalize / SEO / flags

Unchanged from prior approved sections: signed visitor cookie; UTC daily cycle; Callout activation; idempotent finalize (tie → King); SEO after core stable; feature flags including `FEATURE_CROWN_BATTLE`, `FEATURE_X_CALLOUT_LIVE`, `FEATURE_MOMENTUM`, `FEATURE_CAPTCHA`, `ADMIN_API_TOKEN`, `VISITOR_COOKIE_SECRET`.

---

## 17. Approval checklist

- [x] Hard pivot; free competition; Crown cannot be bought
- [x] Seeded first King; Momentum deferred
- [x] URL-first free add; progressive verification
- [x] SSRF + sanitize + server authority; no DevTools theater
- [x] Domain verification ≠ Callout verification
- [x] Proceed with plan execution (Tasks 1–3 done; continue Task 4+)

---

## 18. Non-goals

V2 Momentum formulas; multi-kingdom; load-test harness; visual regression CI; live malware APIs; image CDN proxy; cosmetic DevTools blocking.
