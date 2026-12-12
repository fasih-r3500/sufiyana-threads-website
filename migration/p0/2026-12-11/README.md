# P0 catalog snapshot — 2026-12-11

Read-only snapshot of the public catalog API on `2026-12-11T23:55Z`, taken before any
Medusa work so that the rebuild has a frozen, reviewable input.

## Files

| File | What it is |
|---|---|
| `catalog.json` | Raw `GET https://sufiyanathreads.com/api/catalog` response, `200`, `content-length: 78157`, stored byte-for-byte as the API returned it |
| `catalog-MD.json` | Raw `GET /api/catalog?collection_id=MD` response |
| `catalog-AC26.json` | Raw `GET /api/catalog?collection_id=AC26` response |
| `catalog-SC26.json` | Raw `GET /api/catalog?collection_id=SC26` response |
| `catalog-NB.json` | Raw `GET /api/catalog?collection_id=NB` response |
| `catalog-AT.json` | Raw `GET /api/catalog?collection_id=AT` response |
| `data-quality.md` | Field-by-field quality report on the snapshot |
| `image-weight-audit.md` | Image weight audit (HEAD on every distinct image URL) plus AVIF/responsive estimate |
| `image-weight-audit.json` | Machine-readable audit: per-image path, owning SKU, status, content-type, bytes, pixel dimensions |
| `credentials-checklist.md` | One-line-per-credential handover list |

Checksums of the raw files are in `SHA256SUMS`.

Everything here was fetched with `curl` (no writes, no authenticated calls, no browser
automation, nothing else on the site touched). No Replit code or database was accessed.
No secret values appear in any file here.

## What this snapshot does and does not contain

**It contains 69 products.** That is the whole of what the public endpoint exposes:
17 `MD`, 9 `AC26`, 13 `SC26`, 16 `NB`, 14 `AT`.

**It does not contain the hidden SC26 rows.** The `SC26` (Summer Collection 2026) numbering
runs `ST-SC26-001` … `ST-SC26-051`, but only 13 of those SKUs are visible:
`002, 009, 012, 019, 027, 030, 031, 037, 039, 043, 044, 048, 051`.
38 SKU numbers in that range are absent from the public API — consistent with the
"roughly 47 hidden SC26 rows" described in the brief. **They must come from an
authenticated export later.** Nothing in this snapshot guesses at their contents:
there are no placeholder rows, no inferred names, no inferred prices.

The per-collection fetches returned exactly the same rows as the unfiltered fetch (row
for row, field for field), so a collection filter does not reveal anything extra. There
is no pagination parameter that widened the result set either — the endpoint returned its
full response for each request.

## Evidence trail

| Request | HTTP | Content-Length | Notes |
|---|---|---|---|
| `/api/catalog` | 200 | 78157 | `cache-control: private`, `ratelimit: limit=500, remaining=497, reset=821` |
| `/api/catalog?collection_id=MD` | 200 | 13059 | 17 rows |
| `/api/catalog?collection_id=AC26` | 200 | 12849 | 9 rows |
| `/api/catalog?collection_id=SC26` | 200 | 11192 | 13 rows |
| `/api/catalog?collection_id=NB` | 200 | 17557 | 16 rows |
| `/api/catalog?collection_id=AT` | 200 | 23556 | 14 rows |

Rate budget used: 6 of 500 requests in the window. Nothing else was requested from the
store itself.

Image URLs in the snapshot are **relative** (`MD/ST-MD-017/1792758187712-2.jpeg`). The
public bucket base recorded in the existing storefront config
(`next.config.mjs` → `lib/supabase/getImageURL.jsx`) is:

```
https://kafuzagkxrwfflshmfhk.supabase.co/storage/v1/object/public/product-images/
```

That is a public read-only storage origin, not a credential.

## Reproducing

```sh
curl -sS -o catalog.json https://sufiyanathreads.com/api/catalog
for c in MD AC26 SC26 NB AT; do
  curl -sS -o "catalog-$c.json" "https://sufiyanathreads.com/api/catalog?collection_id=$c"
done
```

Re-running will not reproduce the checksums: the catalog is live and changes. This
directory is the frozen input the import tool and its tests are pinned to.
