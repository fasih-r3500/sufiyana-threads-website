# Sufiyana Threads — storefront

**Live @ sufiyanathreads.com**

The customer-facing storefront for Sufiyana Threads, a Pakistani clothing label: the
home page, collections, product pages, cart and checkout, About, Contact, SEO and the
marketing hooks.

## Stack

- **Next.js 16** (App Router, React 19), CSS Modules for the design system
- **Medusa store API** for the published catalog, carts, delivery options, payment methods
  and orders (PKR regions, publishable key server-side only)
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
variables are set, the pages read the live catalog. Cart and checkout need the live store:
without it they show a connecting message rather than an invented price.

```bash
npm test   # catalog + cart/checkout rules: addresses, the unpriced UK lane, a PK bank-transfer order
```

## Environment variables

Names and dummy values live in `.env.example`; never commit a real value.

| Name | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Absolute site URL for canonical links, sitemap, robots |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | WhatsApp Business number (digits only); unset hides every WhatsApp affordance |
| `NEXT_PUBLIC_META_PIXEL_ID` | Meta Pixel id (defaults to the shop's pixel `1032616793093296`); the pixel only starts after marketing consent |
| `META_CONVERSIONS_API_TOKEN` | Server-side Meta Conversions API access token; empty disables server-side `Purchase` events, and the browser pixel still tracks |
| `NEXT_PUBLIC_MEDIA_BASE_URL` | Media host in front of the R2 bucket (default `https://media.sufiyanathreads.com`); stored `*.r2.dev` URLs are rewritten to it, pre-built `derived/w<width>/…` image URLs are built from it, and the staff photo rewrite reads from it |
| `MEDUSA_BACKEND_URL` | Store API base URL |
| `MEDUSA_PUBLISHABLE_KEY` | Store publishable key (server-side only — no `NEXT_PUBLIC_` prefix) |
| `REVALIDATE_SECRET` | Lets the shop server clear saved shop reads through `/api/revalidate`; unset refuses every call |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key for the invisible bot check at Place order; with the secret key set, the widget loads at checkout |
| `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile secret key, server-side only (no `NEXT_PUBLIC_` prefix); verifies the token with Cloudflare Siteverify at Place order |

## Meta tracking

The storefront uses Meta Pixel `1032616793093296` and sends `PageView`, `ViewContent`,
`AddToCart`, `InitiateCheckout`, `Contact` and `Purchase` after marketing consent, matching
the previous storefront's event names, product-level SKUs, PKR values and `Purchase` event id
(`order-<orderId>`). The server also sends a Conversions API `Purchase` for eligible orders
(cash on delivery, bank transfer, or a captured card payment) with the same event id, so Meta
deduplicates the browser and server copies. Server events stay off until
`META_CONVERSIONS_API_TOKEN` is present in the server environment; the browser pixel still
works without it. Consent is stored under `sufiyana-marketing-consent` (`accepted` or
`declined`) and mirrored in a first-party cookie so the server can check it after an order.
No names, emails, phone numbers, addresses, payment details or order notes are sent to Meta.

## Project layout

```
app/
  layout.js                 header, footer, floating UI, metadata, fonts
  (home)/page.js            home: three-slide photo hero, Featured row, Collections pair and More collections, making film and story, Customer reviews, Questions
  shop/                     collections + all products
  about/                    the brand story
  contact/                  contact details + message form
  cart/                     the basket, quantity changes and totals from the store
  checkout/                 address, delivery, payment, order placement
  checkout/confirmation/    order reference, next steps and the WhatsApp hand-off
  [collection_id]/          collection listing (Quiet index grid, kind tabs, sort, end sections)
  [collection_id]/[id]/     product detail (Bag bar gallery, garment details, Description, Size guide, delivery and payment, product video, stock state, add to bag, reviews)
  api/collections/          the menus' collections and published photos, kept for a minute
  api/revalidate/           clears the saved shop reads, with a secret
  api/site-images/preview/  opens and leaves a private preview of a site photo
  robots.js, sitemap.js     SEO
components/                 one folder per UI component, with its CSS Module
  Header/                   the bar, its Suits and Collections panels, and the full-screen phone menu
  Footer/                   the stitched hem, four columns of links, contacts and logo
  ResponsiveImage/           picture element for AVIF/WebP derivatives with original fallback
  SitePreviewBar/           the bar staff see during a private preview, with its Leave button
  CartDrawer/               the bag drawer opened by the header and by add-to-bag and card quick-add actions
data/fixtures/              offline sample catalog
lib/
  store.js                  read-only store API client (Pakistan region, retries, graceful failure)
  catalog.js                view models for the pages, store or fixture
  reviews.js                read-only client for the store's review route
  best-sellers.js           read-only client for the store's best sellers route
  home.js                   home below the hero: Featured, Best sellers join, Trending fallback, pair facts and skip rule, More collections
  home-constants.js         shared Featured and collection rail batch and pool sizes
  checkout/
    store-client.js         server-side store API client for carts, checkout and orders
    address.js              per-country address rules (PK city list + province, UK postcode)
    lanes.js                delivery/payment decisions (unpriced lane, COD restriction)
    flow.js                 order placement orchestration (testable with a mock client)
    turnstile.js            server-side Cloudflare Turnstile verification for Place order
    cart-service.js         cart/checkout reads and mutations, cookie-backed cart id
    actions.js              Server Actions used by the forms and the drawer
    session.js              the cart and order cookies (HttpOnly)
    cart-view.js, order-view.js  store objects -> the shapes the pages render
  money.js                  price formatters (client-safe)
  collections.js            collection photo sources, artwork and order
  menu-collections.js       the shop's collections as menu links: order, card picture rule and short names
  collection-banner.js      collection banner copy: kinds, piece count and lowest prices from products
  collection-page.js        client-safe collection grid rules: kind groups, price sort, review subline
  collection-page-data.js   server data: one limit=50 review read, own-first reviews, More collections
  hero.js                   the three home hero slides: own words and order, staff changes, lowest price
  site-images.js            read-only client for the store's site images route, picked by the clock
  site-images-request.js    the site images one page shows, private preview included, and its share picture
  collection-extras.js      collection size chart from store metadata (validated)
  banner-dimensions.js      reads an image's size from its first bytes, and the image width hints
  photo-shapes.js           width / height of each product photo, for the product page's photo frame
  display.js                storefront display rules (see below)
  media.js                  rewrites stored media URLs onto the media host and maps them to pre-built derivatives
  media-paths.mjs           the media host, the derivative widths and the staff photo rewrite, shared with next.config.mjs
  meta/                     Meta Pixel and Conversions API payloads, consent, client and server senders
  site.js, whatsapp.js      site constants and the one list of menu and footer links, WhatsApp deep links
  whatsapp-line.js          when the floating WhatsApp label may show its line by itself
```

## Store data rules

- Only published products are rendered. Drafts never reach a page: the store API does not
  return them and no admin call is ever made.
- Prices are PKR only, resolved through the region whose countries include Pakistan
  (`storeRegion` in `lib/store.js`). It is not "the region whose currency is PKR":
  the UK region also uses PKR. If no region covers Pakistan, no region is guessed:
  the catalog load fails with `NoPakistanRegionError` and the last good catalog keeps serving.
- A product whose variants allow backorder with an empty inventory pool renders as
  **made to order**; a product at zero stock without backorder renders as **sold out**. Both
  states show on the product card and the product page.
- The product page follows the Bag bar layout: a full-width swipe gallery with photo count
  and a bottom bar pinned on phones (thumbnail, name, sizes, price, stock and button on
  desktop; two made-to-order buttons at zero stock with Made for you steps under the
  photos). Gallery photos run edge to edge on phones at each photo's own height, and sit in
  the approved three-column grid on desktop, each whole at its own shape; nothing is
  cropped, padded, blurred or placed on a coloured ground. Photo shapes are measured on the
  server through `lib/photo-shapes.js` so each photo's space is held before it loads. The
  sand tile shows the collection link, name, Urdu name, subtitle, always-open Fabric and
  embroidery from `metadata.product_details` (`fabric`, `embroidery`) plus Pieces from
  recognized 2- or 3-piece suit product types, a Description row remembered on the device, a
  folded Size guide row with the product or collection size chart and the default garment
  measurements table (left out when the chart in effect is saved as `hidden: true`), a
  folded Delivery and payment row, the WhatsApp link and the product code. Disclaimer,
  reviews, More from the collection, HomeCraft and the footer follow. A piece with `metadata.video_url` (and optional `video_poster_url`) shows its video second in
  the gallery behind a Video chip; nothing loads before the tap, then it plays muted with an
  unmute control.
- The cart, delivery options and payment methods are read from the store every time. Prices,
  line totals and the order total are displayed from the cart/order object the store returned;
  the browser never calculates a price or assumes free delivery.
- A delivery option the store has not priced is **quoted on request**, never free (see
  [Cart and checkout](#cart-and-checkout)).
- Cash on Delivery is offered only when the store's region lists it, the delivery address is in
  Karachi, and the selected delivery option is the Karachi lane. Card payment is not offered.
- **Shop reads are reused for an hour** (`lib/shop-cache.js`), because every read wakes the
  shop's database and counts against its monthly transfer: the product list, regions,
  collections, newest reviews, best sellers and site photos. One product's reviews are reused
  for a day. So an edit in the shop can take that long to show on a page, and checkout still
  shows the live price and stock. The pages keep `revalidate = 60`, and Next.js saves only a
  200 answer, so a failed read is tried again at the next rebuild.
- **The product list is also held in memory** for up to an hour, so the database stays quiet
  when the host pauses its Data Cache. The refresh route cannot reach that copy: price, stock,
  product and collection edits can take the full hour, and two servers can differ until then.
- **Showing other edits sooner**: `POST /api/revalidate` with `Authorization: Bearer
  <REVALIDATE_SECRET>` clears every saved shop fetch, so reviews, best sellers and site photos
  change at the next page rebuild, within about a minute. It refuses every call while the
  secret is unset.
- If the store stops answering after a catalog has loaded, a server that holds that catalog
  keeps serving it.
- Staff swap the website's own photos on the Site images page of the shop admin, and the
  website reads them from `GET /store/site-images` (`lib/site-images.js`): the three home hero
  slides, the banner and the card of each of the six collections, the About picture and the
  picture a shared link carries.
  - **Menu photos**: the website also reads a place for each menu photo (`menu-new-in`,
    `menu-3-piece`, `menu-2-piece`, `menu-hijabs`, `menu-kurtis`, `menu-sale`; `place` in
    `lib/site.js`) and shows its computer photo at every width. Staff can publish there once the
    shop admin offers these places; until then, and for a place with nothing published, the file
    under `public/menu/` shows. The menus get them from `/api/collections`.
  - **Read order**: the site photo, then the collection metadata photo below, then the file
    shipped here. A photo saved under the bucket's `*.r2.dev` address is rewritten to the media
    host first; a photo on any other host counts as none.
  - **Timing**: the answer is reused for an hour, so a published photo can take that long to
    show unless the refresh route above is called. After a quiet spell the first visitor still
    gets the page as it was and the next one the new photo. The answer also carries the
    scheduled versions with their times, and the website picks by the clock as it builds a page.
  - **When the route fails** the last answer stays, and a server that never had one shows the
    metadata and shipped photos, so no page fails over it.
  - **Phone photos** show up to 640 px wide on the hero and the collection banner, 767 px on
    cards and 900 px on the About page. Without one, phones show the computer photo.
  - **Load speed**: pages ask the website's own address for the pre-built sizes of a site photo
    (`/site-photos/w<width>/<file>.avif` or `.webp`), and a rewrite in `next.config.mjs` reads
    them from the media host. A second connection to the media host made the first photo of a
    page up to 2 seconds later on a slow phone line (1.6 Mbit/s, 150 ms). Vercel keeps a copy
    after the first visitor of each deployment in each region, and these files count towards
    its Fast Data Transfer, as the shipped photos do. The rule in `lib/media-paths.mjs` passes
    only the pre-built sizes of files named the way the store names a site photo, so it is not
    an open proxy. A size that fails falls back to the original on the media host, and the
    link-sharing picture stays at its media host address.
  - **Private preview**: the admin's preview link opens `/api/site-images/preview?token=…`. The
    store checks the token, which it signed and which lasts 30 minutes, and names the page to
    open; the website then turns on Next.js Draft Mode for that browser. Previewed pages are
    built per request and stored in no shared cache, and a bar with a Leave button marks them.
- Without a site photo, collection photos come from Medusa collection metadata, with shipped
  crop photos as defaults:
  - `banner_image` remains the collection card art for the home More collections row, the
    Shop collection cards and the menu's Collections panel, and is left untouched.
  - `banner_wide_image` (validated https URL on the media host) is the wide photo for the
    one-photo collection banner and the desktop home hero slide; when absent those surfaces
    use the shipped crop under `public/hero/` (`wide-<ID>.jpg`).
  - `banner_phone_image` (same validation) is the phone home hero photo; when absent the
    three slide collections use the shipped `public/hero/phone-<ID>.jpg`, then the wide photo.
- The collection page and the shop collection row each follow one rule:
  - **Collection page**: one full-width photo at 480 px on desktop and 440 px on phone,
    cropped to cover from the centre, with the breadcrumb, name, sale tag (sale collection
    only) and facts overlaid near the bottom. The name appears once; there is no repeated
    heading. Kinds, piece count and lowest prices are computed from the collection's Medusa
    products, never stored as copy in code. A product's confirmed description line saved in
    Medusa names its garment: when that line calls the piece a hijab, its kind is Hijab even
    while the source category still says Dupatta or Kurti, so the 17 Modest pieces read
    Hijabs in the banner, kind tabs and Shop Type filter.
  - **Collection page body (Quiet index)**: below the banner, every piece sits on one page
    in the home card style (square corners, 3:4 photo, red sale tag, Cormorant name with
    the gold Urdu spelling): four across on desktop and two across on phone, with no Load
    more. A top bar shows the piece count, kind tabs with counts only where a collection
    mixes kinds, and sort (Newest, Price low to high, Price high to low) only where prices
    differ. After the last piece come More collections (every other collection in the shared
    order with card art and the home facts line, five across on desktop and a sideways rail
    on phone, plus See all in the shop), Customer reviews, and How each piece is made (the
    home band's three shared steps without the film and story, plus Read our story).
  - **Shop collection row**: every card is framed to the one shared 1367:2048 portrait crop
    (`object-fit: cover`) from `banner_image` and declares that frame, so the cards keep one
    height. Six cards sit in one row on desktop with each card's piece count beneath it, and
    phones scroll the same row sideways at 128px card width. Each card links to the
    collection's own page; no sale ribbon overlays the card.
- The home page below the hero is rebuilt from the live catalog:
  - **Featured**: the four newest pieces under New arrivals, and a second tab that is Best
    sellers when the store backend's `GET /store/best-sellers?limit=24` route answers with at
    least four published catalog pieces, or Trending otherwise. That read-only route returns
    `{ best_sellers: [{ product_id, units }], limit, window_days: 90 }` (most units in orders
    from the last 90 days, canceled and draft orders left out, no customer or order details).
    Trending is the catalog fallback while the route is missing, fails, or resolves fewer
    than four pieces: live sale pieces first with the largest discount leading, then the
    catalog's newest order, leaving out the New arrivals row. No stand-in pieces are shown.
    Each tab carries up to 24 pieces, with four cards across on desktop and a peeking rail on
    phones. The rail starts with four cards and adds four more as the reader scrolls close to
    its end, so product images load only as cards arrive. View all goes to `/shop`.
  - **Collections**: Winter Collection 2026 and Season End Sale as two 4:5 look photos side
    by side with heading, live facts (count and lowest current and previous prices from the
    collection's products), sale tag and Shop link over a dark fade. The piece rail starts
    with three pieces under each look photo, skipping the cards initially shown in the
    Featured row (either tab); the look photo is the first remaining piece with a photo, else
    any member piece with a photo, else the collection crop. The rail carries up to 24 pieces
    of that collection and adds three more as the reader scrolls close to the end. Phones
    stack the pair and put the pieces in a peeking rail.
  - **More collections**: every other collection with card art, in the shared collection
    order, as the shop's own card art at 1367:2048: four across on desktop, two by two on
    phones, with See all in the shop going to `/shop`.
  - **How each piece is made**: a sand band with its left-aligned heading, the three making
    steps on a gold line (fabrics curated from all over Pakistan, embroidery by hand, delivery
    across Pakistan, UK, USA, Canada, Qatar, UAE and more), then the framed hand embroidery
    film (the media host's `videos/embroidery-film-phone.mp4` for phones and
    `videos/embroidery-film-720.mp4` for computers, with matching WebP posters)
    beside The hands behind every thread (the founder's story as a young
    widow in iddat), the About page's Urdu line with its English line, and Read our story to
    `/about`. The embroidery film has its own playback policy: it plays muted, inline and
    looped on phones and computers, but only after the page has loaded and the film is
    within about one screen of view. It pauses off screen or in a hidden tab and keeps a
    visible play/pause button; reduced motion, data saver, 2G or 3G and browsers that
    refuse autoplay keep the poster with a play button. The About page's origins film keeps
    the stricter `useDeferredVideo` rule.
  - **Customer reviews**: one large quote at a time from the review route with previous and
    next controls. The active quote sits in normal flow so the section hugs its height;
    moving to another quote animates the section height over 0.28 s to match the quote fade
    and rise, then returns to auto height, and reduced motion switches instantly. **Questions**: seven
    questions with answers from the shop's own pages (cash on delivery in Karachi, bank
    transfer and cash on delivery payment, delivery across Pakistan and to the UK, USA,
    Canada, Qatar, UAE and more with delivery outside Pakistan quoted on request, finding a
    size, made-to-order and sold-out pieces on WhatsApp, and contact details), opening
    and closing through a height transition.
  - Home product cards use square corners, 3:4 photos, the square red discount tag, the type
    line, the Cormorant name with the gold Urdu spelling and the square quick add box; headings
    are Marcellus in sentence case with no eyebrow
    line; the section gap is 64 px on desktop and 44 px on phones, with no per-section reveal
    animation. New Arrival and Our Products are no longer on the home page.
- The home hero shows three full-bleed photo slides. Until staff change them, they are Winter
  Collection 2026 (`/WC26`), Season End Sale (`/SC26`, with the lowest sale price from Medusa)
  and Autumn Collection 2026 (`/AC26`), in that order. Staff can replace a slide's photos,
  heading, line, button words, link and place in the order (`lib/hero.js`). `{lowest price}` in
  a line becomes the lowest current price among the products the button opens, so no price is
  ever typed. The red "Up to 50% off" tag shows on a slide that opens the sale. Each slide fills the viewport
  height on desktop and phones (`100dvh` when supported, with `100svh` and `100vh` fallbacks),
  keeps seven-second autoplay, arrows and slide dots in a white row at the bottom. No film is
  loaded on the home hero, and the first slide photo preloads with high fetch priority.
- The bar, the phone menu and the footer share one list of links, `MENU` in `lib/site.js`. From
  1024 px wide the bar shows New in, Suits, Hijabs, Kurtis, Collections and Sale, the logo, then
  Our story, Contact and the bag; Suits and Collections open panels. Narrower screens show a
  Menu button, the logo and the bag, and the menu fills the screen. New in opens the Shop page's
  piece list, which is newest first, so no season is named in the menu.
- The menus and the footer list every collection the Shop page shows, in its order, without the
  word Collection. The names come from `/api/collections`, which the browser asks for once, when
  a menu opens or the footer comes near. Until it answers, and when it cannot, the built-in list
  in `lib/site.js` (`MENU.collections.builtIn`) shows, so no page and no checkout waits on it.
  A collection added, renamed, reordered or retired is edited in that list too, and a new type
  of clothes and a sale with its own collection still need an edit in `lib/site.js`.
- On the home page the bar starts see-through over the hero with a white logo, words and icons,
  leaves with the photo, and comes back on paper once the photo has passed.
- Image `sizes` hints follow the box each image is really painted into. The full-width
  collection banner and home hero ask for the viewport width; the shop collection row or a
  home card asks for one card's width for the number of cards rendered.
- Catalog images are served through `ResponsiveImage` as a `<picture>`: the AVIF source and
  WebP image srcset list the pre-built derivatives at 320, 480, 800, 1200 and 1600 pixels on
  the media host (`derived/w<width>/<original path>.avif|.webp`), preserving mixed-case paths
  and encoding spaces. A source that cannot be mapped (local sample artwork or a logo) renders
  as a plain image, and a failed derivative request falls back once to the original URL.
  Product cards request the hover image only on hover-capable devices at pointerenter or
  focus; the first card on a collection page preloads with high priority and the second is
  eager at auto priority.

## Phase 2 gate

The collection and product pages read the live store only after the backend parity report
was green. The evidence lives in the backend repository, `fasih-r3500/sufiyana-threads-backend`:
PR 3 and PR 4 carry the parity runs (35/35, then 36/36) and an independent oracle that shares
no code with the importer and found 0 disagreements across 116 products and 236 variants.

## Performance notes

Measured with Lighthouse 13.8 against this branch's production build: mobile form factor,
`--throttling-method=simulate`, CPU x4, **Slow 4G** = 150 ms RTT / 1,638 kbps and **3G** =
300 ms RTT / 400 kbps, three runs per cell for the audit, medians below. Video bytes are
non-zero, which is the proof the films actually play.

| page | profile | LCP before → after | total bytes | image bytes | video bytes | requests |
| --- | --- | --- | --- | --- | --- | --- |
| home | Slow 4G | 3.67 s → **3.61 s** | 5.58 MB → **1.85 MB** | 1.29 → 0.95 MB | 3.92 → **0.46 MB** | 86 → 90 |
| home | 3G | 18.78 s → **13.61 s** | 4.56 MB → **1.85 MB** | 1.29 → 0.95 MB | 2.91 → **0.46 MB** | 86 → 89 |
| collection ¹ | Slow 4G | 2.41 s → **2.35 s** | 0.45 MB → **0.43 MB** | 0.12 → 0.12 MB | — | 53 → 52 |
| collection ¹ | 3G | 9.06 s → **8.94 s** | 0.45 MB → **0.43 MB** | 0.12 → 0.12 MB | — | 53 → 52 |
| product | Slow 4G | 3.48 s → **2.81 s** | 4.27 MB → **0.61 MB** | 0.36 → 0.10 MB | 3.56 → **0.08 MB** | 52 → 62 |
| product | 3G | 12.94 s → **10.60 s** | 3.69 MB → **0.61 MB** | 0.36 → 0.10 MB | 2.98 → **0.08 MB** | 52 → 62 |

Except for the collection rows (see ¹), "before" is the audit's measurement of PR 2 on the same
machine, method and profiles. The home 3G figure is the median of two runs (one Lighthouse run
failed to write a report); every other audit cell is a median of three.

¹ The collection rows are this correction's own measurement, not the audit's: "before" is
merged main (`5e8c5b6`) and "after" is this branch, both built from the same tree and measured
with Lighthouse 13.8 on the offline sample catalog (the measurement machine has no store
credentials), nine Slow 4G runs and ten 3G runs per side, interleaved. The audit's live-store
collection cell was 2.93 → 3.37 s (Slow 4G) and 11.93 → 14.00 s (3G) at 0.60 → 0.64 MB. Its 2 s
3G gap did not reproduce in this harness — ten runs of the unchanged main build span
8.47–10.46 s — so the 3G row above claims only what this harness can show.

One cell came out worse in the perf round. What it was, with the numbers:

- **It is page weight, not a code path.** The collection page is prerendered HTML (TTFB 14–41 ms),
  reads the catalog once per render, still preloads its first card with `fetchpriority="high"` and
  `loading="eager"` — Lighthouse's LCP-discovery check passes on priority hint, discoverability
  and not-lazy — and its grid links still do not prefetch RSC payloads. Nothing gained a round
  trip and nothing lost its priority.
- **Bytes are that page's LCP.** On 3G, 0.45 MB at 400 kbps is 9.0 s and the measured LCP was
  9.06 s: the card image finishes long before that, the page's total transfer does not. Measured
  on one harness, the perf round took the collection page from 0.42 MB to 0.45 MB.
- **The font bytes were one file fetched twice.** Manrope is a variable font, and all five
  `manrope-*-normal-*.woff2` in `public/fonts` were byte-identical because Google served the same
  file for every weight. Self-hosting gave each weight's `@font-face` its own copy, so a collection
  page that renders the heading at 500 and the sale banner at 700 downloaded that 24 KB file twice:
  90 KB of fonts. Keeping the same weights the port declares (Manrope 400–800, Cormorant Garamond
  400/600/700) but pointing every face of a family at one shared file, and deleting the duplicates,
  lets the browser fetch it once: 66 KB of fonts, 0.43 MB of page and one request fewer.
- **The result, plainly.** Collection: 2.41 → 2.35 s (Slow 4G), 9.06 → 8.94 s (3G). The weight
  regression is gone and the 3G LCP cell is not recovered: this harness reproduces the weight
  growth exactly and the 3G LCP spread not at all (see ¹), so the duplicate font bytes are a
  real, deterministic saving and nothing more is claimed for 3G.
- **Home did not regress** on the same harness: 1.37 → 1.35 MB, 3.11 → 3.14 s on Slow 4G (flat
  inside that same noise band) and 14.59 → 12.62 s on 3G, over fourteen and six interleaved runs
  per side.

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
was running alongside. Without store credentials the same build renders the offline sample
catalog from `data/fixtures/catalog.json`; before/after pairs stay comparable because both sides
use it, but the byte totals are lighter than a live-store build (0.43 MB against 0.64 MB).

What changed, and why:

- **Home hero note:** the home hero now loads three photo slides through `ResponsiveImage`
  with no film. The video byte figures below measure the earlier film hero that it replaced.
- **Hero film is 12 s and re-encoded** into 720p / 720-wide H.264 and VP9 variants
  (8.53 MB → 1.04 MB desktop, 0.54 MB mobile). Each film renders one concrete `<video src>`
  chosen in JavaScript by viewport and `canPlayType` (`lib/video-source.js`); no `<source>`
  tags remain, so a browser never fetches a second format or size. Phones, slow or save-data
  connections and reduced motion get the poster with an accessible play control. A fast
  desktop starts the film after load plus idle, or on the first interaction, with one request.
  If the visitor turns reduced motion on mid-visit, an automatic film pauses.
- **The About film uses the same single-source policy**: 6,305,624 B → 4,257,126 B (720-tall
  H.264), 2,600,175 B (720-tall WebM) and a 360-wide pair for phones (1,962,735 B MP4 /
  1,465,226 B WebM), chosen once rather than by media-query sources.
- **A product's own video loads only after a tap**: `metadata.video_url` and
  `metadata.video_poster_url` put the clip second in the product gallery behind a Video chip;
  it plays muted with an unmute control and the old craft banner clip is gone.
- **Photos and posters are pre-encoded to AVIF and WebP**; the first home hero slide photo is
  preloaded as its AVIF srcset with `fetchpriority="high"`, and the Header logo no longer
  inserts a preload link.
- **Menu photos load when a menu opens.** The phone menu and the two panels are not in the page
  before that, so their photos in `public/menu` and the collection card pictures cost nothing
  to a visitor who never opens one.
- **Fonts are self-hosted** as woff2 in `public/fonts`, so no request leaves the browser for
  `fonts.gstatic.com`. Manrope (400–800) and Cormorant Garamond (400/600/700) keep one
  `@font-face` per declared weight, all pointing at the same deduplicated file, so a page downloads
  it once instead of once per weight it renders. Marcellus (400, one 14 KB file) is used for
  the home hero and home section headings (Featured, Collections with the pair and More
  collections names, How each piece is made with its step titles and story lines, Customer
  reviews with the quote, and Questions), for the collection page banner name and for the large
  words of the menus and the footer headings; Poppins
  stays for the body text and controls. Noto Nastaliq Urdu (subset, 400–700, one 135 KB file)
  renders the Urdu spelling beside product names, and its SIL OFL license sits beside it in
  `public/fonts`. Metric-matched local fallback faces in `app/fonts.css` use `size-adjust`,
  `ascent-override`, `descent-override` and `line-gap-override` for the existing families, so
  text does not reflow when the woff2 swaps in.
- **Home and shop paint complete.** Neither route has a streaming `loading.js` fallback, so
  the prerendered HTML already holds the product content and the footer sits below it. If a
  fallback is ever rendered, `StoreConnecting` fills at least `100svh`. The consent banner and
  WhatsApp button sit in their own fixed layers, so mounting the banner or loading fonts moves
  neither.
- **Navigation links do not prefetch RSC payloads** where the content is already below or the
  link is shared chrome: every link of the bar, the menus and the footer, Hero carousel links, the home
  Featured, Collections, How each piece is made and Questions links, product card links, the
  collection back-link and the empty-bag shop link all set
  `prefetch={false}`. In Next 16 a single route prefetch fans out into separate segment
  requests, so these two remaining defaults kept the initial page at 5 to 9 extra fetches.
- **Card images** use the media host's pre-built AVIF and WebP derivatives instead of the
  Vercel optimizer. They keep lazy loading; a collection listing preloads its first card with
  high priority, its second card is eager at auto priority, and grid links no longer prefetch
  RSC payloads for every card (that alone was 38 extra requests on a collection page). The
  ProductCard hover image is fetched only on hover-capable devices on pointerenter or focus.
- **Product photos keep their own shape** on the product page: edge to edge on phones, as tall
  as the window allows beside the details on desktop, never cropped or padded.
  `lib/photo-shapes.js` reads each photo's shape from the first bytes of its 320 px derivative
  (cached for six hours), so the HTML already holds the photo's space and nothing below it moves
  when it loads. A photo that could not be measured opens at 2:3 and takes its shape on load.
- **Local collection banners and hero crops** ship as pre-encoded AVIF and WebP files under
  `public/derived/w<width>/` with full-size JPEG fallbacks under `public/hero/` and the
  earlier banner WebPs in `public/`. `ResponsiveImage` maps both local paths and remote
  metadata images at the five widths; the hero and banner photos use these derivatives.
- **Catalog pages are ISR** (`revalidate = 60`) and known collections/products are
  prerendered, so HTML can be cached for a minute; `/videos`, `/fonts` and `/derived` are
  served with a one-day `max-age` and `must-revalidate` (not `immutable`, since the names are not hashed).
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
  out, so the CDN is used without touching store data. Catalog images then resolve to the
  pre-built `derived/w<width>/<path>.avif` or `.webp` objects, served directly from Cloudflare
  with a one-year immutable cache and no Vercel optimizer transform. Photos staff publish on
  the Site images page are the exception: pages ask for them at `/site-photos/…`. Set
  `NEXT_PUBLIC_MEDIA_BASE_URL` to change the host; the rewrite is a no-op when a URL is
  already on the media host. `next/image` remains only for local site artwork (the header,
  footer and About logos and the product fallback image); sample artwork renders as a plain
  image. `images.qualities`, `deviceSizes` and `imageSizes` stay limited to the five derivative
  widths.

## Customer reviews

Reviews and ratings are read from the store's review route at request time
(`lib/reviews.js` → `GET /store/reviews`, publishable key). The home and collection lists are
reused for an hour and a product page's reviews for a day, unless the refresh route clears them:

- the home Customer reviews section is one request with `limit=8`, showing one quote at a time with previous and next;
- a collection page Customer reviews section is one request with `limit=50`, showing this collection's pieces first by SKU then the newest from across the shop, up to 8 quotes, one at a time with the reviewed piece's photo, name and Urdu spelling;
- a product page is one request with `sku=<SKU>`, which also returns
  `rating: { average, count }` (or `null`);
- the Product JSON-LD publishes `aggregateRating` only when the route returns a rating — the
  old imported numbers are never used as a fallback, and a product with no reviews shows an
  honest empty state.

**No reviewer name, review text or snapshot of the rows is committed to this repository.** If
the route is unreachable, both surfaces show the empty state rather than an invented one.

## Cart and checkout

The shopping flow is server-first. A cart id sits in an HttpOnly cookie (`st_cart_id`), so the
bag survives a reload and the cart page and drawer read the same store cart. The publishable
key stays on the server: every cart/checkout call goes through `lib/checkout/store-client.js`,
reached only from Server Components and Server Actions.

What the flow does:

- **Add to bag** on the product page and on every product card, and **quantity changes** in
  the drawer and on `/cart`. A card's quick-add control appears on hover or keyboard focus on a
  pointer device and is always visible on touch screens; a product with more than one size
  offers its sizes first and sends the chosen variant. Requested quantities are clamped to
  1–10 and updated through the store's line-item routes.
- **Address** on `/checkout`: the country choices are the store's regions. Pakistan asks for
  a **city from a fixed list** — Karachi first, then the cities the shop sells to, then
  "another city in Pakistan" with a province — and the province follows the city (Karachi is
  Sindh), so the store's Karachi zone is matched on `pk` / `SD` / `Karachi` without a typed
  spelling deciding it. The city list and the city → province map live in
  `lib/checkout/address.js`. The United Kingdom asks for a postcode. Saving the address also
  moves the cart onto that country's region, so the store's own region rules apply.
- **Delivery options** are whatever the store returns for that address, with the store's
  prices. An option with no amount, or one the store marks `data.unpriced`, is shown as
  **quoted on request**: it is not selectable here, it is never displayed as free, and order
  placement is blocked with a WhatsApp hand-off so a courier rate can be agreed with a person.
  That is the United Kingdom lane today.
- **Payment methods** are the store's `/store/payment-methods?region_id=` answer, narrowed by
  `paymentChoices` in `lib/checkout/lanes.js` — the one function that reads the store's own
  `delivery_restriction` field. A method the store marks `karachi` is offered only when the
  address is in Karachi *and* the selected delivery option is the Karachi lane, which is what
  the store's completion guard checks. When cash on delivery is not on offer, the option is not
  rendered and one sentence says why and what to do instead (pay by bank transfer, or choose
  the Karachi delivery option). Card is not offered.
- **Order placement** first runs the Cloudflare Turnstile bot check when both keys are set,
  then creates the payment collection/session for the chosen provider and completes the cart.
  It reports only what the store answered: an order redirects to the confirmation page; a
  refusal (unpriced lane, COD outside Karachi, sold-out race, backend error, open-order cap or
  failed bot check) comes back as a readable message on `/checkout`. Nothing is reported as a
  success unless the store returned an order. An `open_order_cap` refusal from the store
  (ST-112) keeps the store's own wording in a distinct alert, whether it is the cap reached,
  missing email or phone, or the brief busy-lock message.
- **Confirmation** (`/checkout/confirmation`) reads the order back from the store, shows the
  `#ST-<display_id>` reference, the order's own totals, the delivery address and the payment
  instructions the store's payment session published (bank details when configured, the
  amount, the reference). The primary action is the WhatsApp hand-off with a pre-filled message
  carrying the reference and total. For a bank transfer the page says the order is held for 48
  hours while the transfer clears.

Failure states are explicit: no delivery option for the address, an option with no price, and
any backend error each render a sentence a buyer can act on — never a silent success.

### Bot check at Place order

`placeOrderAction` verifies Cloudflare Turnstile on the server before the store is called.
The widget is rendered with `appearance: interaction-only` and the site is meant to use
Cloudflare's Managed mode, so most shoppers never see it and only a suspected bot gets the
interactive check. The client sends the token in `cf-turnstile-response`; the server posts it
to Cloudflare Siteverify with `TURNSTILE_SECRET_KEY` and expects the `place_order` action.

The check fails open when Cloudflare itself is slow or down. The server decides this from its
own call to Siteverify, never from anything the browser claims:

- If Cloudflare Siteverify times out (5 seconds), is unreachable, returns a non-200 response,
  an invalid secret or `internal-error`, the order continues and the server logs the skip.
- If the widget script fails or no token arrives within 5 seconds of pressing Place order, the
  form submits without a token and the server still asks Siteverify. The order continues only
  if Siteverify is unavailable as above.
- If Cloudflare is reachable and rejects the token or its absence (`missing-input-response`,
  `invalid-input-response`, `timeout-or-duplicate`, `bad-request`, or a token issued for a
  different action), Place order shows "We could not confirm this order was placed by a person.
  Nothing has been charged. Please try again, reloading the page if this keeps happening, or
  contact us on WhatsApp and we will help." and creates no order. A shopper whose browser blocks
  the widget is therefore refused while Cloudflare is up.

With either environment variable unset the widget is not rendered and the check is skipped, so
deploying the code before adding the keys changes nothing for shoppers. Cloudflare's published
test keys work for local proof and never verify a live order. The backend's open-order cap
remains the separate limit on open unpaid orders per buyer.

### Production vercel.app addresses

The bot check only accepts `sufiyanathreads.com` and its subdomains, so `next.config.mjs`
sends every request on the project's production `vercel.app` hosts to the same path on
`https://sufiyanathreads.com` with a 307. Hosts are listed by exact name, which leaves pull
request previews on their own links. Add any new production `vercel.app` host to that list.

## Display rules

`lib/display.js` holds the storefront-only display rules:

- `COLLECTION_DISPLAY_NAMES` — collection titles shown on the site, keyed by collection id.
  SC26 shows the marketing name "Season End Sale" while the store keeps its own title.
  **Change a display name here**; delete an entry to fall back to Medusa's title. Give the
  same collection in `MENU.collections.builtIn` (`lib/site.js`) the new name, without the word
  Collection: every page's footer shows that list until the shop answers.
- `NEW_ARRIVAL_WINDOW_DAYS` (120) — a product carries the "New Arrival" badge when its
  original creation date (`metadata.source_created_at`, carried through the import) is
  inside the window. 120 days reproduces the live shop today (ST-SC26-051, 106 days, shows
  it; ST-NB-001, 208 days, does not).
- Product naming (`isCodeBasedTitle`, `productNameFields`, `productLabel`, `productReference`)
  reads the Medusa `title`, `subtitle` and `metadata.name_urdu`. A product whose title is
  still the importer's derived code title falls back to its SKU. Labels for page titles,
  WhatsApp messages and Meta events read "Zaitoon, olive green silk 3-piece suit".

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

Cart, checkout, payments and the confirmation page are implemented in this repository (see
[Cart and checkout](#cart-and-checkout)). The backend's order emails, admin buttons and card
payment remain outside the storefront's scope; the United Kingdom lane is deliberately left
unpriced until the captain sets a courier rate.

## License

Personal project for learning and business use.
