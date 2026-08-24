# KINGOF Crown Battle — Design Spec (V1)

**Status:** Approved (amended 2026-08-24 — URL-first submit + security doctrine)  
**Date:** 2026-08-24  
**Source:** Master implementation prompt + hard-pivot decision (remove bid ranking) + URL-first / SSRF / server-side security amendment  
**Product line:** ONE CROWN. ONE FIGHT. EVERY DAY.

---

## 1. Product decision (locked)

| Decision                         | Choice                                                                                                                                        |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Relationship to Outbid/bid board | **Hard pivot** — Crown Battle is the product; bid ranking leaves the homepage                                                                 |
| Payments in V1                   | **None** for competition. Stripe/promo/bid credit code deprecated (keep behind redirects / dead code removal in later tasks; do not drive UX) |
| Kingdoms                         | **One:** King of AI Coding                                                                                                                    |
| Official votes                   | Crown Votes — one human ≈ one vote; no login                                                                                                  |
| Challenger qualification         | Community pick among 3–5 eligible products (Momentum **V2**)                                                                                  |
| Social                           | X Callout required to activate title fight; engagement → Momentum only in V2                                                                  |
| Tie                              | Incumbent King retains Crown                                                                                                                  |

---

## 2. Golden path (V1)

1. Land on homepage → see live battle (King vs Challenger)
2. Tap preferred product → vote accepted (no signup)
3. See result + reign/defenses
4. Optionally choose tomorrow’s challenger
5. Optionally share
6. Leave or explore Hall / product / battle pages

**Click budget:** vote in one tap after landing. No onboarding modal, email, X connect, or payment before vote.

---

## 3. Mental models

| Model                   | Meaning                                                |
| ----------------------- | ------------------------------------------------------ |
| Crown Votes             | Decide today’s winner. Start every battle at 0–0.      |
| Next Challenger support | Separate from Crown Votes; picks who fights tomorrow.  |
| Callout                 | Public commitment that activates the scheduled battle. |
| Reign / Defense         | Persistent status until dethroned.                     |

Homepage must **not** explain Momentum math, fraud scores, or bid history.

---

## 4. Scope gate

### Build Now (V1)

1. One Kingdom (`ai-coding`)
2. One King + one live Crown Battle / day
3. No-login voting + practical anti-abuse
4. Reign + defense tracking; dethrone / defend finalization (idempotent)
5. After-vote: reveal results (configurable; default after vote)
6. 3–5 tomorrow candidates + one support pick / visitor / window
7. Product verification (domain/X/email claim) for selected challenger
8. X Callout generation + verification adapter (mock + manual admin fallback)
9. King “Share Defense” CTA (share URL only; not required)
10. Shareable OG cards: live battle, defended, dethroned
11. Basic Hall of Kings (past reigns list)
12. Minimal admin (env-token gated): verify callout, suspend product, invalidate votes, force finalize
13. Analytics events for vote / support / share / battle lifecycle
14. URL redirects from obsolete bid/discovery routes
15. Tests for vote, finalize, tie, challenger selection, callout mock
16. **URL-first free product add** (paste URL → safe metadata fetch → confirm → Added)
17. Explicit product lifecycle: Added → Domain Verified → Eligible → Official Challenger → Callout Verified → Crown Battle
18. **Security doctrine:** no DevTools / right-click “protection”; all authority server-side

### Build Later (V2+)

- Momentum scoring, X engagement weighting, diminishing returns
- Multi-Kingdom, streak titles, embeddable badges
- Rich records engine, predictions, notifications
- Full tournament bootstrap UI (V1 may **seed** first King via admin/script)
- CAPTCHA provider (abstract now; escalate later)

### Reject / remove from primary UX

- Bid, outbid, pay-to-rank, free listing IP claim as competition
- Leaderboard-by-money homepage
- Signup before vote
- Disabling right-click, F12, DevTools, or console as a “security” measure

---

## 5. Phase A — Repository audit (concise)

### Stack (preserve)

- Next.js 16 App Router, React 19, TypeScript, Tailwind 4
- Drizzle + Neon Postgres (`src/db/schema.ts`)
- next-intl (10 locales), Vitest (100% coverage thresholds on `src/domains/**` + `src/lib/**`)
- Vercel crons, Sentry optional, GA + DataFast optional
- Resend email, Stripe (deprecate for V1 competition)

### Current domain (bid-era)

| Module                       | Role                                         | V1 fate                                                   |
| ---------------------------- | -------------------------------------------- | --------------------------------------------------------- |
| `domains/leaderboard`        | Rank by `totalBid`                           | Replace queries; retire bid ranking                       |
| `domains/payments` + `promo` | Stripe bid checkout                          | Deprecate; remove from UX                                 |
| `domains/submissions`        | URL → product + bid                          | Reuse metadata fetch; rebrand to “enter Kingdom” / verify |
| `domains/clicks`             | Outbound click + `hashIp` / bot / rate limit | **Reuse patterns** for votes/referrals                    |
| `domains/discovery`          | random picks, hidden gems, most-clicked      | Remove from homepage; redirect routes                     |
| `domains/email`              | Manage-link mail                             | Reuse for verification / callout reminders                |
| `domains/marketing`          | SEO helpers, sitemap consumers               | Keep; rewrite copy + routes                               |

### Schema today

`categories`, `products` (incl. `totalBid`, `manageTokenHash`, `email`), `bids`, `promo_*`, `clicks`, `random_picks`, `sponsors`, `ranking_snapshots`, `hidden_gem_picks`, `webhook_events`, `metadata_cache`, `free_listing_claims`.

**Reuse:** `products` (slug, name, url, icon, xHandle, status), URL normalize helpers, `metadata_cache`, `IP_HASH_SALT` hashing.  
**Map:** `categories` → `kingdoms` (migrate one row `ai-coding`) or add `kingdoms` and soft-deprecate categories.  
**Retire from product:** bid ranking fields driving UI; discovery pick tables; promo as competition.

### Public URL inventory (must redirect or transform)

| Current                                                                                  | V1 action                                                                                                                  |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `/{locale}`                                                                              | Transform → live battle homepage                                                                                           |
| `/{locale}/product/[slug]`                                                               | Keep → competition profile                                                                                                 |
| `/{locale}/submit`                                                                       | Transform → join / verify product                                                                                          |
| `/{locale}/how-it-works`, `/rules`                                                       | Rewrite copy                                                                                                               |
| `/{locale}/[category]`                                                                   | Redirect → `/kingdoms/ai-coding` (or home)                                                                                 |
| `/{locale}/categories`, `/discover`, `/most-clicked`, `/new`, `/products`, `/by-country` | 301 → home or kingdoms                                                                                                     |
| `/{locale}/outbid-alternative`                                                           | Rewrite or 301 home (anti-Outbid page may stay as marketing)                                                               |
| `/manage/[token]`                                                                        | Keep for product owner tools (verify, callout, defense share) — remove increase-bid                                        |
| `/payment/*`, Stripe webhooks                                                            | Soft-deprecate; 410 or redirect                                                                                            |
| **New**                                                                                  | `/battle/[slug]`, `/kingdoms/ai-coding`, `/kings`, `/hall-of-kings`, `/api/vote`, `/api/challenger-support`, cron finalize |

No redirects in `next.config.ts` today — add explicit permanent redirects.

### Anti-abuse precedents

`src/domains/clicks/tracking.ts`: `hashIp`, `isBot`, `isRateLimited`, `getClientIp` — extend into vote domain (signed visitor cookie + unique `(battle_id, visitor_id)`).

### Gaps

- No admin app (only manage tokens)
- No feature-flag module
- No voting / battle tables
- No X API
- Coverage gate is 100% on domains/lib — new domain code must be tested to the same bar

---

## 6. Domain model (V1)

New tables (names follow Drizzle snake_case; adjust if collisions):

- `kingdoms` — slug, name, `current_king_product_id`, config JSON (timezone, result visibility, windows)
- `reigns` — kingdom, product, started/ended, defenses, ending_reason
- `battles` — kingdom, king, challenger, status enum, starts/ends, winner, vote aggregates
- `votes` — battle, product, visitor_id, risk_status, network_hash, unique(battle, visitor)
- `challenger_windows` — kingdom, opens/closes, status
- `challenger_candidates` — window, product, support_count
- `challenger_supports` — window, product, visitor_id, unique(window, visitor)
- `product_verifications` — product, method, status, evidence
- `social_callouts` — battle/product, provider, external_id, verification_status, token
- `competition_events` — type, battle, payload, share visibility
- `admin_audits` — actor, action, before/after, reason
- `anonymous_visitors` — id, cookie issued_at (optional; may be cookie-only + DB on vote)

Battle statuses (server-validated):  
`draft` → `awaiting_product_verification` → `awaiting_callout` → `callout_verification_pending` → `scheduled` → `live` → `completed` | `cancelled` | `disputed` | `invalidated`

---

## 7. Voting (V1)

- Issue HttpOnly Secure signed cookie `ko_vid` (HMAC with server secret).
- On `POST /api/vote`: resolve visitor, bot check, rate limit, battle must be `live`, product must be king or challenger, insert vote with unique constraint.
- Risk score stored; only `valid` counts toward aggregates (suspicious quarantined).
- Results: default **hidden until this visitor has voted** (config flag).
- Public display: valid vote counts / percentages only.

---

## 8. Daily cycle (configurable UTC for V1)

Illustrative defaults in kingdom config (not hardcoded in UI):

| Time (UTC)  | Event                                              |
| ----------- | -------------------------------------------------- |
| 00:00       | Battle live                                        |
| During day  | Vote + challenger support                          |
| 18:00       | Challenger nominations/support close               |
| 20:00       | Next challenger announced; activation window opens |
| 20:00–23:00 | Verify + Callout                                   |
| 00:00       | Battle ends → finalize → next live                 |

Cron: `finalize-battles`, `close-challenger-window`, `expire-callout-slots` (replace bid-era crons).

---

## 9. Challenger + Callout

1. Support votes pick winner among shortlist (admin/seeded eligible products for V1; open submit → pending approval).
2. Winner must verify ownership.
3. KINGOF generates Callout text + unique battle URL/token.
4. `SocialVerificationProvider` interface: `verifyCallout`, mock impl, manual admin mark verified.
5. On timeout → next candidate.
6. King cannot block; gets Share Defense link only.

---

## 10. Finalization

Single transactional, idempotent job: lock battle → stop votes → tally valid → tie = king wins → update reign → events → OG payloads → commit.

---

## 11. SEO migration (after core stable)

- Rewrite homepage meta to Crown Battle language.
- Sitemap: home, kingdom, battles, products, hall-of-kings, how-it-works, rules.
- 301 obsolete discovery/bid routes.
- Preserve `/product/[slug]` where possible.
- Dynamic OG per battle state.

---

## 12. Feature flags (env)

```
FEATURE_CROWN_BATTLE=1
FEATURE_X_CALLOUT_LIVE=0
FEATURE_MOMENTUM=0
FEATURE_CAPTCHA=0
FEATURE_MULTI_KINGDOM=0
ADMIN_API_TOKEN=...
VISITOR_COOKIE_SECRET=...
```

When `FEATURE_CROWN_BATTLE=0`, do not ship mixed bid+battle homepage (hard pivot: flag gates rollout / kill switch only).

---

## 13. Open points (defaults if unstated)

| Topic            | Default for V1                                                                                                 |
| ---------------- | -------------------------------------------------------------------------------------------------------------- |
| Product entry    | **URL-only** → safe server metadata fetch → user confirms → free **Added**; ownership verify before title shot |
| First King       | Seed script / admin crown (no full tournament UI)                                                              |
| Shortlist source | Eligible (verified + safety) products; community ranks among 3–5                                               |
| Locales          | Keep next-intl; ship battle UX strings in `en` first, stubs elsewhere                                          |
| Manage token     | Reuse for owner verify + callout dashboard                                                                     |

---

## 14. Approval checklist

Please confirm:

- [x] Hard pivot + V1 scope above
- [x] Seeded first King (no tournament UI in V1)
- [x] Momentum deferred
- [x] X live API feature-flagged; mock + admin verify in V1
- [x] Proceed to implementation plan execution
- [x] URL-first free add; competition gated by verification lifecycle
- [x] No client-side inspection-blocking as security

---

## 15. Non-goals for this design doc

Full V2 Momentum formulas, multi-kingdom, load-test harness, visual regression CI (optional later). Cosmetically disabling right-click / DevTools.

---

## 16. URL-first product onboarding (locked)

A user enters **only a website URL**. KINGOF fetches public metadata server-side.

| Field              | Source                                |
| ------------------ | ------------------------------------- |
| Website URL        | User                                  |
| Product name       | `<title>` / Open Graph                |
| Description        | `meta description` / `og:description` |
| Logo / image       | `og:image` / favicon                  |
| Favicon            | site icon                             |
| X/Twitter account  | metadata if present                   |
| Canonical / domain | Parsed / canonical tag                |
| Category           | Suggested; user confirms              |
| Screenshot         | Optional later (V2)                   |

Flow:

```text
PASTE WEBSITE → SAFE SERVER FETCH → metadata + favicon
  → user may correct fields → ADD FREE → status Added
  → Domain Verified (required before official Crown challenge)
  → Eligible Challenger → community Official Challenger
  → Callout Verified → Crown Battle
```

**Added ≠ Eligible.** Existing on the site must not auto-qualify for Crown Battles.

Reuse/adapt: `POST /api/products/preview`, `src/lib/url.ts`, `metadata-parser.ts`, `metadata-cache.ts`. Strip bid CTAs from submit UI.

### Product lifecycle statuses (V1)

| Status                | Meaning                           |
| --------------------- | --------------------------------- |
| `added`               | URL exists; metadata saved        |
| `domain_verified`     | Owner proved control              |
| `eligible`            | Safety + Kingdom checks pass      |
| `official_challenger` | Community selected for title shot |
| `callout_verified`    | Public Callout confirmed          |
| `in_battle` / King    | Active Crown participation        |

Map onto `products.status` + verification tables as needed (may extend enum / use `product_verifications`).

---

## 17. Security doctrine (locked)

> **Do not attempt to secure KINGOF by disabling right-click, DevTools, browser console, keyboard shortcuts, or source inspection. Assume all client-side code and network requests are observable.**
>
> All authoritative competition logic, voting validation, fraud detection, Crown transfer, Momentum calculations, social verification, administrative permissions, and secrets must reside server-side.
>
> The application must remain secure even if an attacker fully understands and manually calls every public frontend API.

| Must NOT depend on browser secrecy | Correct protection      |
| ---------------------------------- | ----------------------- |
| Vote uniqueness                    | Server / DB unique keys |
| Crown winner                       | Server finalization     |
| Momentum (V2)                      | Server                  |
| X verification                     | Server                  |
| Admin                              | Server token / auth     |
| Fraud scoring                      | Server                  |
| Secrets                            | Env / server only       |
| Eligibility / battle windows       | Server                  |

Never ship X secrets, DB credentials, admin tokens, or fraud private keys to the browser.

Cosmetic right-click blocking: **do not implement** (hurts a11y / trust; zero security value).

---

## 18. Metadata fetch SSRF requirements

### Already present (audit 2026-08-24)

`validateFetchUrl` / `isPrivateOrBlocked` in `src/lib/url.ts`; preview route: 8s timeout, 512KB body cap, HTML content-type gate, post-redirect hostname private check, no `file://` / credentials.

### Hardening required before trusting as production-safe (Build Now with submit rebrand)

1. **DNS resolution check** — resolve hostname; reject if any A/AAAA is private/reserved (mitigate DNS rebinding / public name → private IP). Prefer resolve → connect to pinned IP or re-validate after resolve.
2. **Redirect policy** — max N redirects (e.g. 3); validate **each** hop host (not only final URL). Prefer `redirect: "manual"` loop.
3. **Response size / timeout** — keep; ensure enforced on all paths.
4. **Content-type** — reject non-HTML for metadata parse.
5. **Sanitize** — strip tags/control chars from title/description before store/display (React text nodes help XSS; still sanitize for OG/emails).
6. **Images** — do not blindly hotlink untrusted `og:image` into privileged contexts; validate URL with same SSRF rules; V2: proxy/cache images.
7. **Rate limit** preview endpoint per IP.
8. Tests for: localhost, RFC1918, link-local, metadata IP, `file://`, credential URLs, redirect-to-private, oversized body.

---
