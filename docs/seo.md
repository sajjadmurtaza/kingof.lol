# KINGOF SEO

Product-specific application of the commercial SEO playbook (intent → crawlable tech → one H1 per page → trust → re-audit).

## Commercial job

| Layer           | Decision                                                                               |
| --------------- | -------------------------------------------------------------------------------------- |
| Buyer           | Builders and curious visitors who want a fair daily “Crown” fight — not pay-to-win ads |
| Primary queries | KINGOF, crown battle, product of the day vote, kingof.lol                              |
| Action          | Browse kingdoms / hall of kings → vote or submit a product                             |
| Trust           | Free community votes; Crown cannot be bought                                           |

Production host: `https://kingof.lol` (`SITE_URL` in `src/lib/site-url.ts`).

## Supported locales (10)

From `src/i18n/config.ts`: `en`, `zh`, `es`, `ar`, `hi`, `fr`, `de`, `ja`, `ko`, `pt`

Default: `en`. Route shape: `/{locale}/…`.

## Public vs private

**Indexable (static, always in sitemap):**

- `/{locale}` — home
- `/{locale}/kingdoms/ai-coding`
- `/{locale}/hall-of-kings`
- `/{locale}/how-it-works`
- `/{locale}/rules`
- `/{locale}/submit`

**Indexable when approved (DB):**

- `/{locale}/product/{slug}` — approved products only; draft/pending stay out of sitemap and use `noIndex` in page metadata when unpublished

**Private / noindex:**

- `/manage/…` — token manage shell (`src/app/manage/layout.tsx` robots noindex; robots.txt `Disallow: /manage/`)
- `/api/…` — disallowed in robots.txt

## Machine layer

| Asset                                 | Role                                                           |
| ------------------------------------- | -------------------------------------------------------------- |
| `src/app/robots.ts` → `/robots.txt`   | Allow `/`; disallow `/api/`, `/manage/`; AI bots + `/llms.txt` |
| `src/app/sitemap.ts` → `/sitemap.xml` | Static pages per locale + approved products                    |
| Metadata / hreflang                   | `buildPageMetadata` in `src/domains/marketing/seo-metadata.ts` |
| `public/llms.txt`                     | Product facts for assistants                                   |
| `npm run test:seo`                    | Post-build SEO rules (robots/sitemap/metadata)                 |

### Hreflang / `html lang`

- Path prefix for Mandarin: `/zh`
- Hreflang key and `<html lang>`: `zh-Hans` via `htmlLang()` in `src/i18n/config.ts`
- Page metadata and **static** sitemap entries emit `alternates.languages` (xhtml) with `x-default` → `/en…`
- Product sitemap rows omit xhtml alternates (DB-dependent; page metadata still carries hreflang when the product page is rendered)

## Audit commands

```bash
npm run test:seo
npm test -- src/app/sitemap.test.ts src/domains/marketing/seo-metadata.test.ts
```

After deploy: open `https://kingof.lol/robots.txt`, `/sitemap.xml`, `/en`, `/zh` — confirm `lang="zh-Hans"` on `/zh` and static sitemap entries include language alternates.

## When changing hosts

1. Keep `SITE_URL` / env origin in sync (no trailing slash).
2. Re-submit sitemap in Search Console after host moves.
