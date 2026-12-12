# Data-quality report — catalog snapshot 2026-12-11

Source: `catalog.json` in this directory (69 products exposed by the public API).
Every number below was computed from that file. Where a problem depends on the missing
SC26 rows, it is called out rather than averaged away.

## 1. Shape of a row

Every one of the 69 rows carries exactly these 15 keys, no optional ones:

```
id, created_at, collection_name, price, price_uk, sku, description, category,
rating, review_count, images, sizes, collection_id, stock, sale_price
```

There is **no product title / name field**. `title` in the Medusa import has to be derived
from `category` + `sku` until the authenticated export (or an admin-entered name) exists.
The import tool marks derived titles as derived so nobody mistakes them for real copy.

## 2. Per-collection counts

| collection_id | collection_name | products | categories | sizes | price (PKR) | stock sum | images | image bytes |
|---|---|---|---|---|---|---|---|---|
| MD | Modest Collection | 17 | DUPATTA, KURTI | FREESIZE | 6500–6500 | 17 | 34 | 5.4 MiB |
| AC26 | Autumn Collection 2026 | 9 | 3-PIECE-SUIT | FREESIZE | 18500–23500 | 8 | 24 | 60.5 MiB |
| SC26 | Summer Collection 2026 | 13 | 2-PIECE-SUIT | S/M/L | 13499–13500 | 13 | 46 | 90.7 MiB |
| NB | Nabeeha's Collection | 16 | 3-PIECE-SUIT | FREESIZE | 15500–26500 | 0 | 63 | 354.0 MiB |
| AT | Artisan Collection | 14 | 3-PIECE-SUIT | FREESIZE | 16500–32500 | 0 | 54 | 9.6 MiB |
| **total** | 5 collections | **69** | 4 categories | — | 6500–32500 | **38** | **221** | **520.2 MiB** |

`collection_name` is a display label carried on each row, not a separate collection
object: `MD → Modest Collection`, `AC26 → Autumn Collection 2026`,
`SC26 → Summer Collection 2026`, `NB → Nabeeha's Collection`, `AT → Artisan Collection`.
The import tool derives Medusa categories from `collection_id` (stable) and uses
`collection_name` for the display handle/name.

**SC26 is incomplete.** Visible SC26 SKUs are
`002, 009, 012, 019, 027, 030, 031, 037, 039, 043, 044, 048, 051` — 13 of the numbers
1–51. 38 SKUs in that range are not exposed by the public API. Per-collection counts for
SC26 above describe only the visible subset and will grow once the authenticated export
lands. No numbers in this report should be treated as the final SC26 catalogue size.

## 3. Sizes

Sizes are **data, not free text, but also not a fixed catalogue-wide set.** The field is an
array of strings drawn from a 4-value vocabulary actually present in the data:

| value | products |
|---|---|
| `FREESIZE` | 56 (single-element array) |
| `S`, `M`, `L` | 13 (always as the full 3-element array `["S","M","L"]`) |

Observations:

- `FREESIZE` is one token, not `FREE SIZE` or `Free Size` — but the schema is an open
  string array, so a new upload could introduce `XL`, `free size`, `One Size`, etc. with
  nothing rejecting it. **Treat this as an unvalidated enum.**
- All 13 multi-size products are SC26 2-piece suits. Every other product is single-size.
- No product carries a size ordering, a size chart, or a per-size price.
- Because the set is unvalidated and derived from a text column, the Medusa rebuild
  should pin a canonical size option (`Size`) with an explicit value list and reject
  anything outside it at import time rather than trusting the source strings.

## 4. Prices

`price` is an integer in PKR with no decimals, no currency field and no formatting:
values seen are 6500, 13499, 13500, 15500, 16500, 17500, 18500, 19500, 20500, 21500,
22500, 23500, 24500, 25500, 26500, 32000, 32500. `13499` next to twelve `13500`s in SC26
is almost certainly a typo in the source, but it is imported as-is.

- **No product is missing `price`.** No zero or negative prices.
- **`sale_price >= price`: none.** Of 13 products with a sale price, all are
  `13500 → 6500` (or `13499 → 6500`), i.e. 52% off. No sale price equals or exceeds list
  price, no sale price is zero or negative, and no product has a sale price on some sizes
  but not others.
- Only 13 of 69 products (all SC26) have a sale price. The other 56 have `sale_price: null`.

### Missing `price_uk`

**53 of 69 products have `price_uk: null`.** The 16 that have it are **all of NB**, and
all 16 are exactly `100`. So:

- MD (17), AC26 (9), SC26 (13), AT (14) have **no UK price at all** — 53 products.
- NB's UK price is a single flat 100 for products that list between 15500 and 26500 PKR.
  That is a placeholder pattern, not a computed conversion: a 26500 PKR suit and a
  15500 PKR suit cannot both be £100 unless pricing was set by hand.

Consequence for the rebuild: a GBP price list cannot be generated from this snapshot for
53 products, and for NB it would publish a flat £100 across a 1.7× PKR range. The import
tool emits GBP prices only where `price_uk` is non-null and reports the rest as warnings;
the storefront must not fall back to publishing a converted guess without a decision.

## 5. Stock

`stock` is a **single integer per product**, not per size. Range in the snapshot: `0` or `1`
only.

| value | products |
|---|---|
| 1 | 38 |
| 0 | 31 |

- **Zero stock: 31 products** — all 16 NB, all 14 AT, and `ST-AC26-003`. Whole
  collections are at zero. That matches "collection is not on sale yet" far better than
  "sold out", so this is a go-live decision, not a data bug.
- **Negative stock: none.** **Null stock: none.**
- Every SC26 product carries `stock: 1` **for the product as a whole** while having three
  size variants (`S`/`M`/`L`). The source cannot say which size that one unit is, so the
  import keeps exactly that shape: **one shared inventory pool per product**, referenced by
  all of its size variants. Every size shows the product's stock number and a sale in any
  size decrements the pool for all of them. No per-size split is invented, and the pool is
  recorded in the payload so the behaviour is reviewable.

## 6. Images

- **Products with no images: 0.** Every product has between 2 and 6 images.
- **Total image references: 221. Distinct image URLs: 221** — no image is shared between
  products, and no duplicate paths exist.
- **All paths are relative and exactly 3 segments:** `<collection>/<sku>/<timestamp>-<name>.<ext>`.
  No absolute URLs, no bucket-prefixed paths, no query strings. Same shape for all 221.
- Extensions: `jpg` 139, `jpeg` 54, `png` 28 — mixed case (`.JPG`) appears in the NB paths
  and must be preserved exactly, because the storage object key is case-sensitive.
- Filenames embed upload timestamps (`1792758187712-…`) and occasionally WhatsApp artifact
  names (`WhatsApp_Image_2026-10-23_at_5.18.37_PM__1_.jpeg`). Several files are the same
  picture uploaded twice (e.g. `ST-NB-005/…IMG_6019.JPG` appears under two timestamps with
  an identical 6838816-byte body) — deduplicate at re-upload time, not by path.

## 7. Descriptions, ratings and other fields

- **8 products have an empty description** — all SC26: `ST-SC26-051, 048, 044, 043, 039,
  037, 031, 030`. They will import with a blank description.
- `rating` / `review_count` are `0`/`0` for 62 products, and `5`/`1` for 7 (AC26-005,
  AC26-009, SC26-030, AT-008, AT-012, AT-013, NB-001). Those seven are almost certainly
  seeded test reviews, not real ones. Do not migrate counts into Medusa review data
  without checking; the import tool keeps them in `metadata` only.
- `created_at` spans `2026-05-17` → `2026-10-23`. Preserve it as the "added" date.
- `category` is one of four values: `DUPATTA` (16), `KURTI` (1), `2-PIECE-SUIT` (13),
  `3-PIECE-SUIT` (39). It is a product type, orthogonal to collection. SC26 and its
  category line up 1:1, MD is 16 DUPATTA plus one KURTI, and AC26/AT/NB are all
  `3-PIECE-SUIT`.
  Model this as Medusa **product type**, not as a category — the collections are the
  categories.

## 8. Summary of things that need a decision, not a fix

| # | Issue | Count | Needs |
|---|---|---|---|
| 1 | Hidden SC26 rows absent from public API | ~47 (38 missing SKU numbers in 1–51) | authenticated export |
| 2 | `price_uk` missing | 53 products | UK price list decision |
| 3 | `price_uk` flat 100 across a 1.7× PKR range | 16 products | verify NB pricing with captain |
| 4 | Whole collections at `stock: 0` | 30 products (NB, AT) | publish-vs-draft decision |
| 5 | Scalar stock against 3 size variants | 13 products | inventory policy decision |
| 6 | Blank descriptions | 8 products | ~8 lines of copy |
| 7 | Seeded-looking `rating: 5 / review_count: 1` | 7 products | ignore / re-seed |
| 8 | `sizes` values not validated against a fixed enum | all | import-time validation (done) |
| 9 | `13499` typo in one SC26 price | 1 product | captain to confirm |
