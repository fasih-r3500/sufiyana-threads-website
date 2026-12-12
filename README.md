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
data/fixtures/              offline sample catalog
lib/
  store.js                  read-only store API client (PKR region, retries, graceful failure)
  catalog.js                view models for the pages, store or fixture
  reviews.js                read-only client for the store's review route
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

Measured with Lighthouse 13.8 against this branch's production build: mobile form factor,
`--throttling-method=simulate`, CPU x4, **Slow 4G** = 150 ms RTT / 1,638 kbps and **3G** =
300 ms RTT / 400 kbps, three runs per cell, medians below. Video bytes are non-zero, which is
the proof the films actually play.

| page | profile | LCP before → after | total bytes | image bytes | video bytes | requests |
| --- | --- | --- | --- | --- | --- | --- |
| home | Slow 4G | 3.67 s → **3.61 s** | 5.58 MB → **1.85 MB** | 1.29 → 0.95 MB | 3.92 → **0.46 MB** | 86 → 90 |
| home | 3G | 18.78 s → **13.61 s** | 4.56 MB → **1.85 MB** | 1.29 → 0.95 MB | 2.91 → **0.46 MB** | 86 → 89 |
| collection | Slow 4G | 2.93 s → **3.37 s** | 0.60 MB → **0.64 MB** | 0.31 → 0.29 MB | — | 66 → 65 |
| collection | 3G | 11.93 s → **14.00 s** | 0.60 MB → **0.64 MB** | 0.31 → 0.29 MB | — | 66 → 65 |
| product | Slow 4G | 3.48 s → **2.81 s** | 4.27 MB → **0.61 MB** | 0.36 → 0.10 MB | 3.56 → **0.08 MB** | 52 → 62 |
| product | 3G | 12.94 s → **10.60 s** | 3.69 MB → **0.61 MB** | 0.36 → 0.10 MB | 2.98 → **0.08 MB** | 52 → 62 |

"Before" is the audit's measurement of PR 2 on the same machine, method and profiles. Video
bytes are non-zero, which is the proof the films play. The home 3G figure is the median of two
runs (one Lighthouse run failed to write a report); every other cell is a median of three.

One cell is worse than before, and here is why, plainly:

- **collection LCP (2.93 → 3.37 s, 11.93 → 14.00 s).** Page weight is unchanged (0.64 MB) and
  its observed timings improved a lot — HTML TTFB 496 ms → 50 ms and the LCP image's load
  delay 1,507 ms → 13 ms — but Lighthouse's simulated LCP is dominated by its estimated
  element-render delay (~600 ms both sides, main-thread work), and identical 3G runs vary by
  up to 2.5 s. Cutting the collection page's client JS is the next lever there.

### How to re-measure

```bash
# 1. build the branch into .next
NEXT_PUBLIC_MEDIA_BASE_URL=https://media.sufiyanathreads.com \
MEDUSA_BACKEND_URL=… MEDUSA_PUBLISHABLE_KEY=… npx next build

# 2. restart the preview from that build (the port the captain uses)
npx next start -H 0.0.0.0 -p 3939

# 3. three runs per page/profile, then take the median
npx lighthouse http://127.0.0.1:3939/ \
  --chrome-flags="--headless=new" --form-factor=mobile --throttling-method=simulate \
  --throttling.rttMs=150 --throttling.throughputKbps=1638.4 \
  --throttling.cpuSlowdownMultiplier=4 --only-categories=performance
```

Repeat with `--throttling.rttMs=300 --throttling.throughputKbps=400` for 3G. Give the machine
nothing else to do while it runs: two identical 3G runs here differed by 2.5 s when a build
was running alongside.

What changed, and why:

- **Hero film is 12 s and re-encoded** into 720p / 720-wide H.264 and VP9 variants
  (8.53 MB → 1.04 MB desktop, 0.54 MB mobile). It starts programmatically (`play()`) when the
  connection and the visitor's motion preference allow it, and stays a still poster under
  data-saver, 2g/slow-2g or reduced motion. If the visitor turns reduced motion on mid-visit,
  playback pauses.
- **The About film is re-encoded like the hero**: 6,305,624 B → 4,257,126 B (720-tall H.264),
  2,600,175 B (720-tall WebM) and a 360-wide pair for phones (1,962,735 B MP4 / 1,465,226 B WebM)
  with a media query, poster kept, and playback started only when the connection allows it.
- **The product page's craft banner has its own clip** (3 s, 240 px, 62 KB) instead of loading
  the hero film in a 120 px thumbnail; its pause button follows the video's real state.
- **Posters are re-encoded** (272 KB → 168 KB) and the hero poster is preloaded with
  `fetchpriority="high"`.
- **Fonts are self-hosted** as woff2 in `public/fonts`, so no request leaves the browser for
  `fonts.gstatic.com`.
- **Card images** keep lazy loading, and only a page whose grid is the first content (a
  collection listing) preloads its first card, and the second card (the mobile first row) is
  eager. Grid links no longer prefetch RSC payloads for every card (that alone was 38 extra
  requests on a collection page).
- **Catalog pages are ISR** (`revalidate = 60`) and known collections/products are
  prerendered, so HTML can be cached for a minute; `/videos` and `/fonts` are served with a
  one-day `max-age` and `must-revalidate` (not `immutable` — the names are not hashed).
- **Collections are real Medusa collections, with one membership rule.** The catalog loader
  reads `GET /store/collections`, and `belongsToCollection` decides membership by the
  product's Medusa collection id alone (`collectionIdOf` takes `metadata.collection_id`, then
  the store's `external_id`, then the handle for an admin-created collection). Handles route
  URLs, they never decide membership. The collection card's count, the collection page's
  grid, the sitemap and `/‹collection›/‹sku›` all derive from that one rule, so they cannot
  disagree; tests assert each collection's hand-counted membership and that a product resolves
  only on its own collection page. A collection with no pieces yet renders its own page with
  an empty grid. URL segments are unchanged (`/SC26`). A product with no Medusa collection stays
  in the catalog and is linked as `/shop/‹sku›` (every link goes through `productPath` in
  `lib/display.js`), where it resolves by SKU alone.
- **Media comes from `https://media.sufiyanathreads.com`** (Cloudflare in front of the R2
  bucket). The store still stores `*.r2.dev` URLs; `lib/media.js` rewrites the host on the way
  out, so the CDN is used without touching store data. Set `NEXT_PUBLIC_MEDIA_BASE_URL` to
  change it; the rewrite is a no-op when a URL is already on the media host.

## Customer reviews

Reviews and ratings are read from the store's review route at request time
(`lib/reviews.js` → `GET /store/reviews`, publishable key, cached 60 s):

- the home "Words Worth Sharing" section is one request with `limit=8`;
- a product page is one request with `sku=<SKU>`, which also returns
  `rating: { average, count }` (or `null`);
- the Product JSON-LD publishes `aggregateRating` only when the route returns a rating — the
  old imported numbers are never used as a fallback, and a product with no reviews shows an
  honest empty state.

**No reviewer name, review text or snapshot of the rows is committed to this repository.** If
the route is unreachable, both surfaces show the empty state rather than an invented one.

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
2. **Reviews come from the store's review route.** The previous site fetched customer reviews
   from its own review service; this port reads them from `GET /store/reviews` (see
   [Customer reviews](#customer-reviews)). No sample reviews ship with the offline fixture.

Cart, checkout, payments, order states and UK delivery are out of scope here.

## License

Personal project for learning and business use.
