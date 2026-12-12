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
