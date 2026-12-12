# Sufiyana Threads — storefront

**Live @ sufiyanathreads.com**

The customer-facing storefront for Sufiyana Threads, a Pakistani clothing label: the
home page, collections, product pages, About, Contact, SEO and the marketing hooks.

## Stack

- **Next.js 16** (App Router, React 19), CSS Modules for the design system
- **Medusa store API**, read-only, for the published catalog (PKR via the Pakistan region)
- **R2** (or any object store) for product photography
- Tailwind's preflight only; every component styles itself with a CSS Module

## Local development

```bash
npm install
cp .env.example .env.local   # fill in the values you need (names only in the example)
npm run dev
```

Then open <http://localhost:3000>.

With no store configured the storefront renders the offline sample catalog in
`data/fixtures/catalog.json` — a captured Store API response shape (`/store/regions` and
`/store/products` with the fields `lib/store.js` requests) holding sample values — through the
same reader the live store uses, so the pages work without the backend. When the store
variables are set, the pages read the live catalog.

```bash
npm test   # catalog reader against the fixture, store cache under a backend outage, media URL rewrite
```

## Environment variables

Names and dummy values live in `.env.example`; never commit a real value.

| Name | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Absolute site URL for canonical links, sitemap, robots |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | WhatsApp Business number (digits only); unset hides every WhatsApp affordance |
| `NEXT_PUBLIC_META_PIXEL_ID` | Meta Pixel id; unset loads no pixel, and the pixel only starts after marketing consent |
| `NEXT_PUBLIC_MEDIA_BASE_URL` | Media host in front of the R2 bucket (default `https://media.sufiyanathreads.com`); stored `*.r2.dev` URLs are rewritten to it, and it is the only remote host `next/image` may fetch |
| `MEDUSA_BACKEND_URL` | Store API base URL |
| `MEDUSA_PUBLISHABLE_KEY` | Store publishable key (server-side only — no `NEXT_PUBLIC_` prefix) |

## Project layout

```
app/
  layout.js                 header, footer, floating UI, metadata, fonts
  (home)/page.js            home: hero carousel, featured, new arrivals, collections, products, reviews
  shop/                     collections + all products
  about/                    the brand story
  contact/                  contact details + message form
  [collection_id]/          collection listing (filter, sort, load more)
  [collection_id]/[id]/     product detail (gallery, sizes, stock state, reviews)
  robots.js, sitemap.js     SEO
components/                 one folder per UI component, with its CSS Module
data/fixtures/              offline sample catalog + sample reviews
lib/
  store.js                  read-only store API client (PKR region, retries, graceful failure)
  catalog.js                view models for the pages, store or fixture
  money.js                  PKR price formatters (client-safe)
  collections.js            collection artwork, order and sale banner
  display.js                storefront display rules (see below)
  media.js                  rewrites stored media URLs onto the media host
  site.js, whatsapp.js      site constants, WhatsApp deep links
```

## Store data rules

- Only published products are rendered. Drafts never reach a page: the store API does not
  return them and no admin call is ever made.
- Prices are PKR only, resolved through the Pakistan region.
- A product whose variants allow backorder with an empty inventory pool renders as
  **made to order**; a product at zero stock without backorder renders as **sold out**. Both
  states show on the product card and the product page.
- No buy affordance is rendered: Add to Cart, Buy Now and the quantity stepper belong to the
  cart phase.
- Read-only: the storefront makes no cart, checkout, order or write request.
- If the store stops answering after a catalog has loaded, the last good catalog keeps being
  served while it is refreshed in the background.

## Phase 2 gate

The collection and product pages read the live store only after the backend parity report
was green. The evidence lives in the backend repository, `fasih-r3500/sufiyana-threads-backend`:
PR 3 and PR 4 carry the parity runs (35/35, then 36/36) and an independent oracle that shares
no code with the importer and found 0 disagreements across 116 products and 236 variants.

## Performance notes

Measured with Lighthouse 13.8 (mobile, simulated Slow 4G = 150 ms/1,638 kbps and 3G =
300 ms/400 kbps, CPU ×4), three runs per page, medians below. Baseline is PR 2.

To measure: `npm run build` (into `.next`), restart the preview process (`npm start`) so it
serves the new build, then run Lighthouse against it, e.g.
`lighthouse http://localhost:3000/ --form-factor=mobile --throttling-method=simulate`.

Pages measured: `/`, `/SC26` and `/SC26/ST-SC26-051`, against a production build of this
branch with the films playing (started explicitly after hydration), reading the live store. Each "after" cell is the median of three runs, with the LCP range in brackets.

| page | profile | LCP before → after | bytes before → after | image bytes | video bytes before → after | requests |
| --- | --- | --- | --- | --- | --- | --- |
| home | Slow 4G | 3.67 s → 4.44 s (3.91–4.45) | 5.58 MB → 2.02 MB | 1.09 MB | 3.92 MB → 0.48 MB | 90 |
| home | 3G | 18.78 s → 21.77 s (16.70–21.77) | 4.56 MB → 2.01 MB | 1.08 MB | 2.91 MB → 0.48 MB | 89 |
| collection | Slow 4G | 2.93 s → 3.35 s (3.34–3.37) | 0.60 MB → 0.66 MB | 0.30 MB | — | 65 |
| collection | 3G | 11.93 s → 14.01 s (13.99–14.01) | 0.60 MB → 0.66 MB | 0.30 MB | — | 65 |
| product | Slow 4G | 3.48 s → 2.76 s (2.70–3.10) | 4.27 MB → 0.63 MB | 0.11 MB | 3.56 MB → 0.08 MB | 62 |
| product | 3G | 12.94 s → 11.75 s (11.73–11.90) | 3.69 MB → 0.63 MB | 0.11 MB | 2.98 MB → 0.08 MB | 62 |

Baseline figures are the audit's originals (one run per cell, same method); the audit did not
record image bytes or request counts, so those columns have no "before". Non-zero video bytes
are the evidence the films play: Lighthouse's headless Chrome reports neither data-saver nor a
2g connection, so the hero film (`hero-720w.webm`, 0.48 MB) and the craft clip (0.08 MB) load.

Cells worse than the baseline, and why:

- **Home LCP (both profiles).** Lighthouse reports the hero `<video>` as the LCP element. Now
  that the film plays, its first frame is a later paint than the preloaded poster, and on the
  simulated links that frame waits on 0.48 MB of video. The poster is still the first paint
  (requested at high priority within the first ~0.4 s); the page weighs 2 MB instead of
  4.6–5.6 MB.
- **Collection LCP and bytes.** Its *observed* timings improve — TTFB 496 ms → 50 ms and the
  LCP image's load delay 1,507 ms → 13 ms — but Lighthouse's simulated LCP is dominated by its
  estimated element-render delay (main-thread work), which varies by seconds between
  identical 3G runs. The audit kept no per-type breakdown, so the extra 0.06 MB cannot be attributed exactly; the
  page now carries 90 KB of self-hosted fonts that used to come from `fonts.gstatic.com`. Reducing the collection
  page's client JS is the next lever there.

What changed, and why:

- **Hero film is 12 s and re-encoded** into 720p / 720-wide H.264 and VP9 variants
  (8.53 MB → 1.04 MB desktop, 0.54 MB mobile). No autoplay under data-saver, 2g/slow-2g
  or reduced-motion; `preload="none"` so the poster is the first paint, and playback is
  started from an effect once the connection allows it.
- **The product page's craft banner has its own clip** (3 s, 240 px, 62 KB) instead of
  loading the hero film in a 120 px thumbnail.
- **Posters are re-encoded** (272 KB → 168 KB) and loaded once, preloaded with
  `fetchpriority="high"`.
- **Fonts are self-hosted** in `public/fonts` (latin + latin-ext woff2), so no request
  leaves the browser for `fonts.gstatic.com`.
- **Card images** keep lazy loading. On a collection listing, where the grid is the first
  content, the first card is preloaded and the rest of the first row is eager; the home and
  shop grids sit below the fold and stay lazy. Grid links no longer prefetch RSC payloads for every card
  (that alone was 38 extra requests on a collection page).
- **Catalog pages are ISR** (`revalidate = 60`) so HTML can be cached for a minute;
  `/videos` and `/fonts` are cached for a day with `must-revalidate` (their names are not
  content-hashed, so `immutable` would pin a re-encoded file for a year).
- **Media comes from `https://media.sufiyanathreads.com`** (Cloudflare in front of the R2
  bucket). The store still stores `*.r2.dev` URLs; `lib/media.js` rewrites the host on the
  way out, so the CDN is used without touching store data. Set
  `NEXT_PUBLIC_MEDIA_BASE_URL` to change it; the rewrite is a no-op when a URL is already on
  the media host.

## Display rules

`lib/display.js` holds the two storefront-only display rules:

- `COLLECTION_DISPLAY_NAMES` — collection titles shown on the site, keyed by collection id.
  SC26 shows the marketing name "Season End Sale" while the store keeps its own title.
  **Change a display name here**; delete an entry to fall back to Medusa's title.
- `NEW_ARRIVAL_WINDOW_DAYS` (120) — a product carries the "New Arrival" badge when its
  original creation date (`metadata.source_created_at`, carried through the import) is
  inside the window. 120 days reproduces the live shop today (ST-SC26-051, 106 days, shows
  it; ST-NB-001, 208 days, does not).

## Port notes

This storefront was ported from the earlier Vite + React build. Two deliberate deviations,
both recorded here so they are not rediscovered:

1. **The live build is newer than the Vite source clone.** The private Vite checkout ends at
   its August 2026 commit, while the deployed site (December 2026) adds the hero carousel,
   the Bundle/Featured blocks, the About page, the consent banner and the rotating WhatsApp
   prompt. The rendered live pages and their compiled CSS modules were therefore used as the
   design source of truth, with the Vite code as the behavioural reference.
2. **Reviews are not wired.** The previous site fetched customer reviews from its own review
   service. The store holds no review text, so the review section renders its empty state when
   connected to the store; sample reviews are only used with the offline fixture.

Cart, checkout, payments, order states and UK delivery are out of scope here.

## License

Personal project for learning and business use.
