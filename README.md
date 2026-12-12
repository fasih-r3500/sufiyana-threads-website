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
npm test   # catalog reader against the fixture, and the store cache under a backend outage
```

## Environment variables

Names and dummy values live in `.env.example`; never commit a real value.

| Name | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Absolute site URL for canonical links, sitemap, robots |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | WhatsApp Business number (digits only); unset hides every WhatsApp affordance |
| `NEXT_PUBLIC_META_PIXEL_ID` | Meta Pixel id; unset loads no pixel, and the pixel only starts after marketing consent |
| `NEXT_PUBLIC_MEDIA_BASE_URL` | Public base of the R2 media bucket; the only remote host `next/image` may fetch |
| `MEDUSA_BACKEND_URL` | Store API base URL |
| `MEDUSA_PUBLISHABLE_KEY` | Store publishable key (server-side only — no `NEXT_PUBLIC_` prefix) |

## Project layout

```
app/
  layout.js                 header, footer, floating UI, metadata, fonts
  page.js                   home: hero carousel, featured, new arrivals, collections, products, reviews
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

The "video bytes → 0" cells below were measured before the films were started explicitly
after hydration (a `preload="none"` video was never loaded once `autoPlay` flipped on). The
films now play on normal connections, so those cells and the byte totals need re-measuring.

| page | profile | LCP before → after | bytes before → after | video bytes |
| --- | --- | --- | --- | --- |
| home | Slow 4G | 3.67 s → 3.72 s (median of 3) | 5.58 MB → 1.47 MB | 3.92 MB → 0 |
| home | 3G | 18.78 s → 15.02 s (range 14.29–17.29) | 4.56 MB → 1.47 MB | 2.91 MB → 0 |
| collection | Slow 4G | 2.93 s → 3.36 s (median of 3) | 0.60 MB → 0.64 MB | — |
| collection | 3G | 11.93 s → 12.69 s (range 12.69–14.02) | 0.60 MB → 0.64 MB | — |
| product | Slow 4G | 3.48 s → 2.77 s (median of 3) | 4.27 MB → 0.53 MB | 3.56 MB → 0 |
| product | 3G | 12.94 s → 10.74 s (range 10.58–10.84) | 3.69 MB → 0.53 MB | 2.98 MB → 0 |

Baseline figures are the audit's originals (one run per cell, same method). The "after"
figures are medians of three fresh runs except where a range is given. The collection page is
the one cell where the simulated LCP does not improve: its *observed* timings do — TTFB
496 ms → 50 ms and the LCP image's load delay 1,507 ms → 13 ms — but Lighthouse's simulated
LCP is dominated by its estimated element-render delay (~600 ms on both sides, i.e. main-thread
work), and that model varies by up to 2.5 s between identical 3G runs. Reducing the collection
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
