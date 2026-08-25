# Crown Battle V1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the bid leaderboard homepage with a single-Kingdom daily Crown Battle (no-login vote, tomorrow challenger pick, Callout activation with mock/admin X verify, reign/defense, share cards, redirects).

**Architecture:** New `src/domains/battle/` (votes, finalize, challengers, callouts) beside existing Drizzle schema; homepage becomes battle-first; bid/payment/discovery UI removed or 301’d; X behind `SocialVerificationProvider`.

**Tech Stack:** Next.js 16, Drizzle/Neon, Vitest, next-intl, existing `hashIp`/cookie patterns, env feature flags.

**Spec:** `docs/superpowers/specs/2026-08-24-crown-battle-design.md`

## Global Constraints

- Hard pivot: no bid ranking on primary surfaces; **Crown cannot be bought**.
- **100% free** to add, vote, and compete. Never monetize votes, Crown, outcomes, challenger priority, Momentum, defenses, or reign.
- Golden path: land → tap → vote → result → optional tomorrow pick; no signup; no payment.
- Messaging on home / vote / challenge / rules: free, no bidding, no pay-to-win.
- Coverage: new code under `src/domains/**` and `src/lib/**` must meet Vitest 100% thresholds.
- X API not required for V1; mock + admin verify; `FEATURE_X_CALLOUT_LIVE=0` default.
- Momentum deferred (`FEATURE_MOMENTUM=0`).
- Tie → incumbent King keeps Crown.
- Do not invent Stripe/X credentials; document env vars in `.env.example`.
- Preserve `/product/[slug]` and locale prefix; add 301s for obsolete routes.
- Terminology: King, Crown, Kingdom, Challenger, Callout, Battle, Defense, Dethroned, Reign — not Bid/Outbid.
- **Security:** Never disable right-click/DevTools/console as security. Assume all client code is public. Secrets never in client JS / misuse of `NEXT_PUBLIC_*`.
- **Server authoritative:** votes, Crown, finalize, eligibility, verification, fraud, admin — public APIs safe when called directly.
- **Submit:** URL-first **ADD FOR FREE**; Added ≠ Eligible; progressive verification.
- **Domain verification ≠ X Callout** — both required for official battles where configured.
- **SSRF:** DNS pin, per-hop redirects, size/timeout/content-type, sanitize, image URL checks, rate limit.
- **No MAC addresses.** Do not treat one IP as one person.
- Precise badges only — never vague “Safe/Trusted company” without a defined process.
- Spec: `docs/superpowers/specs/2026-08-24-crown-battle-design.md` (incl. Security DoD §15).

---

## File map (target)

| Path                                          | Responsibility                                        |
| --------------------------------------------- | ----------------------------------------------------- |
| `src/db/schema.ts`                            | Add kingdom/battle/vote/reign/… tables; keep products |
| `src/domains/battle/config.ts`                | Kingdom timing, result visibility, flags              |
| `src/domains/battle/visitor.ts`               | Signed `ko_vid` cookie                                |
| `src/domains/battle/vote.ts`                  | Cast vote, risk, duplicates                           |
| `src/domains/battle/finalize.ts`              | Idempotent end-of-battle                              |
| `src/domains/battle/challenger.ts`            | Support + selection + activation timeout              |
| `src/domains/battle/callout.ts`               | Generate text/token; verify via provider              |
| `src/domains/battle/social-provider.ts`       | Interface + mock + manual                             |
| `src/domains/battle/queries.ts`               | Live battle, hall, product stats                      |
| `src/domains/battle/events.ts`                | Competition events for UI/OG                          |
| `src/app/api/vote/route.ts`                   | POST vote (server-authoritative)                      |
| `src/lib/sanitize-metadata.ts`                | Strip untrusted HTML from fetched fields              |
| `src/domains/products/domain-verification.ts` | DNS / meta / well-known ownership                     |
| `src/domains/products/safety.ts`              | SafetyProvider mock + pending_review                  |
| `src/domains/products/reports.ts`             | Report product                                        |
| `src/app/api/cron/finalize-battles/route.ts`  | Cron                                                  |
| `src/app/[locale]/page.tsx`                   | Battle homepage                                       |
| `src/components/battle/*`                     | Vote UI, countdown, after-vote, tomorrow              |
| `src/app/[locale]/battle/[slug]/page.tsx`     | Battle detail + OG                                    |
| `src/app/[locale]/hall-of-kings/page.tsx`     | Past reigns                                           |
| `src/app/[locale]/kingdoms/[slug]/page.tsx`   | Kingdom page                                          |
| `next.config.ts` or `src/proxy.ts`            | Redirects                                             |
| `vercel.json`                                 | Replace bid crons                                     |
| `src/db/seed-crown.ts`                        | Seed Kingdom + first King + live battle               |

---

### Task 1: Schema + seed skeleton

**Files:**

- Modify: `src/db/schema.ts`
- Create: `src/db/seed-crown.ts`
- Modify: `src/db/clear.ts` (clear new tables)
- Test: `src/db/clear.test.ts` (update if needed)

**Interfaces:**

- Produces: Drizzle tables `kingdoms`, `reigns`, `battles`, `votes`, `challenger_windows`, `challenger_candidates`, `challenger_supports`, `product_verifications`, `social_callouts`, `competition_events`, `admin_audits`

- [x] **Step 1:** Add enums + tables to `schema.ts` with FKs, unique `(battle_id, visitor_id)` on votes, unique `(window_id, visitor_id)` on supports, indexes on battle status/ends_at.
- [x] **Step 2:** Update `clear.ts` table list for new tables (order: dependents first).
- [x] **Step 3:** Write `seed-crown.ts` that creates Kingdom `ai-coding`, 4–6 products (reuse existing approved products if present), crowns one King, opens a `live` battle, opens a challenger window with 3–5 candidates.
- [x] **Step 4:** `npm run db:push` against local DB; run seed with guard `CONFIRM_CROWN_SEED=1` for non-local.
- [x] **Step 5:** Commit: `feat(battle): [KO-1] add crown battle schema and seed` (blocked on GPG TTY — pending)

---

### Task 2: Visitor identity + vote domain (TDD)

**Files:**

- Create: `src/domains/battle/visitor.ts`, `visitor.test.ts`
- Create: `src/domains/battle/vote.ts`, `vote.test.ts`
- Create: `src/domains/battle/risk.ts`, `risk.test.ts`
- Modify: `.env.example` (`VISITOR_COOKIE_SECRET`, `FEATURE_*`)

**Interfaces:**

- Consumes: `hashIp`, `isBot`, `getClientIp` from `@/domains/clicks/tracking`
- Produces: `issueVisitorId`, `readVisitorId`, `castCrownVote({ battleId, productId, request }) → { status, battleSummary? }`

- [x] **Step 1:** Write failing tests: first vote ok; duplicate visitor rejected; wrong product rejected; not live rejected; bot rejected; concurrent duplicate via unique constraint.
- [x] **Step 2:** Implement cookie HMAC visitor id + `castCrownVote` with transaction + risk status (`valid` | `suspicious` | `rejected`).
- [x] **Step 3:** Aggregate only `valid` into battle counters (maintain denormalized counts on `battles` updated in same TX).
- [x] **Step 4:** `npm test` — pass; commit: `feat(battle): [KO-1] anonymous crown voting`

---

### Task 3: Finalize + reign (TDD)

**Files:**

- Create: `src/domains/battle/finalize.ts`, `finalize.test.ts`
- Create: `src/domains/battle/reign.ts`, `reign.test.ts`

**Interfaces:**

- Produces: `finalizeBattle(battleId) → { winnerId, outcome: 'defended' | 'dethroned' | 'already_finalized' }`

- [x] **Step 1:** Failing tests: king wins; challenger wins; exact tie → king; double finalize idempotent; defense increments once; reign archive + new reign on dethrone.
- [x] **Step 2:** Implement row lock / status check `live`→`completed`, write `competition_events`.
- [x] **Step 3:** Tests pass; commit: `feat(battle): [KO-1] idempotent battle finalization`

---

### Task 4: Vote API + cron

**Files:**

- Create: `src/app/api/vote/route.ts`
- Create: `src/app/api/cron/finalize-battles/route.ts`
- Modify: `vercel.json` (add finalize cron; remove or keep old crons disabled)
- Test: `tests/api/vote.test.ts` (or colocated) using existing API test patterns if any

- [x] **Step 1:** POST `/api/vote` with CSRF-safe same-origin expectations; set visitor cookie on response.
- [x] **Step 2:** Cron authorized via `CRON_SECRET` (copy pattern from existing cron routes).
- [x] **Step 3:** Tests + commit: `feat(battle): [KO-1] vote API and finalize cron`

---

### Task 5: Homepage battle UX

**Files:**

- Create: `src/components/battle/battle-arena.tsx`, `vote-buttons.tsx`, `countdown.tsx`, `after-vote.tsx`, `tomorrow-challengers.tsx`
- Modify: `src/app/[locale]/page.tsx`
- Modify: `src/i18n/locales/en/*.json` (and minimal keys for other locales to satisfy `validate:i18n`)
- Create: `src/domains/battle/queries.ts`

**Interfaces:**

- Consumes: live battle query; `castCrownVote` via client fetch to `/api/vote`

- [x] **Step 1:** Server-render King vs Challenger, countdown, reign/defenses; hide % until voted (cookie/server flag).
- [x] **Step 2:** Client vote → confirmation → bars → tomorrow challenger list.
- [x] **Step 3:** Mobile-first tap targets; reduced-motion; keyboard buttons; **keep right-click / DevTools / a11y working**.
- [x] **Step 4:** Remove bid leaderboard sections; show **100% free / no bidding / no pay-to-win** near hero.
- [x] **Step 5:** Vote UI copy: **No signup. No payment. One person, one vote.**
- [x] **Step 6:** Manual check + unit tests for presentational helpers; commit: `feat(battle): [KO-1] crown battle homepage`

---

### Task 6: Challenger support + activation

**Files:**

- Create: `src/domains/battle/challenger.ts`, `challenger.test.ts`
- Create: `src/app/api/challenger-support/route.ts`
- Wire: `tomorrow-challengers.tsx`

- [x] **Step 1:** Tests: one support per visitor per window; cannot support King; close window; select top; activation timeout → next candidate.
- [x] **Step 2:** Implement + API.
- [x] **Step 3:** Commit: `feat(battle): [KO-1] tomorrow challenger selection`

---

### Task 7: Verification + Callout provider

**Files:**

- Create: `src/domains/battle/callout.ts`, `social-provider.ts`, `social-provider.mock.ts`, tests
- Create: `src/domains/products/domain-verification.ts`, tests (DNS TXT / well-known / meta)
- Modify: manage UI or thin `/[locale]/challenge/[token]` owner flow
- Create: `src/app/api/admin/callout/verify/route.ts` (token `ADMIN_API_TOKEN` + audit)

- [x] **Step 1:** Domain verification tokens (unpredictable, expiring); server checks DNS/meta/file.
- [x] **Step 2:** Generate Callout copy + unique token URL (**separate** from domain proof).
- [x] **Step 3:** Mock Callout verify; admin override with audit log.
- [x] **Step 4:** On both domain + Callout verified (where required) → battle `scheduled`/`live`.
- [x] **Step 5:** King defense share URL (prefilled text, no API).
- [x] **Step 6:** Badges: Domain ownership verified / Public Callout verified (precise labels only).
- [x] **Step 7:** Commit: `feat(battle): [KO-1] domain + callout verification`

---

### Task 8: Share cards + battle/hall routes

**Files:**

- Create: `src/app/[locale]/battle/[slug]/page.tsx` + `opengraph-image.tsx`
- Create: `src/app/[locale]/hall-of-kings/page.tsx`
- Create: `src/app/[locale]/kingdoms/[slug]/page.tsx`
- Update: product page copy to reign/W-L not totalBid as primary

- [x] **Step 1:** OG images for live / defended / dethroned.
- [x] **Step 2:** Hall lists past reigns.
- [x] **Step 3:** Commit: `feat(battle): [KO-1] battle pages and share cards`

---

### Task 9: Deprecate bid UX + redirects + SEO pass

**Files:**

- Modify: `next.config.ts` redirects (or middleware)
- Modify: `src/app/sitemap.ts`, `robots.ts`, `seo-metadata.ts` copy
- Modify: nav components; disable submit-bid / increase-bid CTAs
- Update: `README.md` product description
- Tests: `seo-rules.test.ts`, redirect tests

| From                                   | To                            |
| -------------------------------------- | ----------------------------- |
| `/:locale/discover`                    | `/:locale`                    |
| `/:locale/most-clicked`                | `/:locale`                    |
| `/:locale/categories`                  | `/:locale/kingdoms/ai-coding` |
| `/:locale/new`                         | `/:locale`                    |
| `/:locale/products`                    | `/:locale`                    |
| `/:locale/by-country`                  | `/:locale`                    |
| `/:locale/:oldCategory` (listed slugs) | `/:locale/kingdoms/ai-coding` |

- [x] **Step 1:** Implement 301s; keep `/product/[slug]`, `/how-it-works`, `/rules`, `/submit` (rebranded).
- [x] **Step 2:** Sitemap only Crown routes + products.
- [x] **Step 3:** `npm test` passes (redirect + sitemap unit tests; built SEO asserts skip until rebuild). Commit deferred.
- [x] **Step 4:** Commit: `chore(battle): [KO-1] retire bid routes and update SEO`

---

### Task 10: Analytics + admin minimal + docs

**Files:**

- Create thin `src/lib/analytics.ts` helpers (GA event names from spec §36) no PII
- Admin routes: invalidate vote, verify callout, crown seed — audit log
- Update `.env.example`, README section Crown Battle

- [x] **Step 1:** Instrument vote_success, vote_duplicate, challenger_support_success, battle_completed, defense, dethroned.
- [x] **Step 2:** Document manual prod steps: `db:push`, seed crown, set secrets, disable Stripe CTAs.
- [x] **Step 3:** Final `npm run verify`; fill Definition of Done checklist in PR.
- [x] **Step 4:** Commit: `feat(battle): [KO-1] analytics admin and docs`

---

### Task 11: SSRF harden + metadata sanitize

**Files:**

- Modify: `src/lib/url.ts`, `src/app/api/products/preview/route.ts`, `src/lib/metadata-parser.ts`
- Create: `src/lib/sanitize-metadata.ts` (+ tests)
- Create: fetch helper with manual redirects + DNS checks
- Tests: SSRF matrix from spec §10 / §36

- [x] **Step 1:** DNS resolve; reject private/reserved A/AAAA; per-hop redirect validation (max 3).
- [x] **Step 2:** Keep timeout/body/content-type; rate-limit preview by IP hash.
- [x] **Step 3:** Sanitize title/description/siteName; strip HTML; validate image URLs with same SSRF rules; initials fallback.
- [x] **Step 4:** Metadata field priority (og:site_name → …); missing OG does not block.
- [x] **Step 5:** Commit: `fix(security): [KO-1] harden metadata fetch against SSRF`

---

### Task 12: Free submit UX + product lifecycle

**Files:**

- Modify: submit flow components + `/api/submit` (remove bid/Stripe path from UX)
- Schema: competition/lifecycle status; raw vs display metadata columns
- Duplicate/claim flow on same domain

- [x] **Step 1:** Paste URL → FETCH → preview → edit → **ADD FOR FREE** → status `added`.
- [x] **Step 2:** Progressive copy (website found → verify to compete).
- [x] **Step 3:** Duplicate domain → view/claim/verify (no second product).
- [x] **Step 4:** Preserve raw fetched metadata; user edits display fields only.
- [x] **Step 5:** Commit: `feat(products): [KO-1] free URL-first product add`

---

### Task 13: Reports + safety provider + cache refresh

**Files:**

- `product_reports` table + API + Report CTA on product page
- `SafetyProvider` interface + mock + admin pending_review
- Metadata cache refresh endpoint (rate-limited)

- [x] **Step 1:** Report reasons; no auto-remove; store visitor + outcome fields.
- [x] **Step 2:** Mock safety check → pending_review when flagged.
- [x] **Step 3:** Owner/admin refresh with rate limit; do not overwrite curated blindly.
- [x] **Step 4:** Commit: `feat(moderation): [KO-1] reports and safety provider`

---

### Task 14: Security regression pack

**Files:**

- `tests/security/*.test.ts` (or domains)
- Optional: script/grep that `NEXT_PUBLIC_` / client bundles lack secret patterns

- [x] **Step 1:** Tests: cannot set Crown/Momentum/valid vote/finalize/trusted via client-shaped payloads; admin 401 without token; forged Callout rejected.
- [x] **Step 2:** Direct `POST /api/vote` without cookie still server-validated.
- [x] **Step 3:** Confirm no right-click/DevTools blockers in codebase (grep).
- [x] **Step 4:** Commit: `test(security): [KO-1] server-authoritative competition guards`

---

## Verification (Definition of Done)

Run and report PASS/FAIL against visitor/crown/challenger/abuse/social/SEO matrix **and** Security DoD (spec §15).

Must have:

- [x] `npm run verify` green
- [x] Duplicate vote blocked; finalize idempotent; tie → king
- [x] No signup / no payment on vote path
- [x] Free messaging visible on home + vote
- [x] Mock Callout path works without X credentials
- [x] Domain verification path works (at least one method)
- [x] SSRF cases blocked; metadata XSS sanitized
- [x] Duplicate product → claim flow
- [x] Report product exists; no auto-remove
- [x] Obsolete routes redirect; homepage is battle not bid ladder
- [x] No DevTools/right-click “security” code
- [x] Secrets not in client bundle smoke check

---

## Explicitly out of this plan

Momentum math, live X API, multi-kingdom, CAPTCHA vendor, tournament UI, visual regression CI, load tests, live malware APIs, image CDN proxy, premium monetization tooling.
