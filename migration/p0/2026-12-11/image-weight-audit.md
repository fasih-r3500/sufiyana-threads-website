# Image weight audit — snapshot 2026-12-11

Method: one HTTP `HEAD` per **distinct** image URL in `catalog.json`, 221 requests, 6 in
flight, run `2026-12-11T23:56Z`. `content-length` is the recorded weight. Pixel dimensions
were read from the response bodies with `Range: bytes=0-…` requests (JPEG `SOF` / PNG
`IHDR`), so the dimensions below are measured, not assumed.

Base URL for the paths below:

```
https://kafuzagkxrwfflshmfhk.supabase.co/storage/v1/object/public/product-images/<path>
```

Per-image data (path, owning SKU, status, content-type, bytes, width, height) is in
`image-weight-audit.json`.

## Headline

| | |
|---|---|
| Distinct image URLs | 221 |
| `HEAD` responses | 221 × `200` (0 failures, 0 redirects, 0 missing objects) |
| Content types | `image/jpeg` 193, `image/png` 28 |
| **Total bytes** | **545,471,988 B = 520.2 MiB** |
| Mean | 2.35 MiB |
| Median | 2.07 MiB |
| Largest | 7.21 MiB |
| Smallest | 0.06 MiB |
| Total source pixels | 1.73 Gpx |
| Source bits per pixel | median 1.95, min 0.56, max 20.26 |

The library is 520 MiB of originals for **69 products**. That is the single biggest
practical problem the rebuild inherits: NB alone is 354 MiB (68%) across 63 images.

### Weight distribution

| bucket | images |
|---|---|
| < 250 KiB | 95 |
| 250–500 KiB | 3 |
| 500 KiB – 1 MiB | 2 |
| 1–2 MiB | 9 |
| 2–5 MiB | 55 |
| > 5 MiB | 57 |

Almost everything is either a small web-export (95 images under 250 KiB) or an untouched
camera file (112 images over 2 MiB). There is no consistent pipeline behind it.

### By collection

| collection | images | bytes |
|---|---|---|
| MD | 34 | 5.4 MiB |
| AC26 | 24 | 60.5 MiB |
| SC26 | 46 | 90.7 MiB |
| NB | 63 | 354.0 MiB |
| AT | 54 | 9.6 MiB |

## The twenty heaviest

All twenty are `6000×4000` (24 MP) NB camera files, 6.3–7.2 MiB each; the twenty together
are 132.3 MiB, i.e. **25% of the library in 9% of the images**.

| # | path | SKU | pixels | bytes |
|---|---|---|---|---|
| 1 | `NB/ST-NB-013/1786625213618-IMG_0450.JPG` | ST-NB-013 | 6000×4000 | 7.21 MiB |
| 2 | `NB/ST-NB-013/1786625227957-IMG_0405.JPG` | ST-NB-013 | 6000×4000 | 7.08 MiB |
| 3 | `NB/ST-NB-005/1786623003254-IMG_6016.JPG` | ST-NB-005 | 6000×4000 | 7.05 MiB |
| 4 | `NB/ST-NB-007/1786623147447-IMG_0558.JPG` | ST-NB-007 | 6000×4000 | 6.98 MiB |
| 5 | `NB/ST-NB-014/1786625249530-IMG_0475.JPG` | ST-NB-014 | 6000×4000 | 6.78 MiB |
| 6 | `NB/ST-NB-010/1786623592227-IMG_0339.JPG` | ST-NB-010 | 6000×4000 | 6.71 MiB |
| 7 | `NB/ST-NB-013/1786625178017-IMG_0524.JPG` | ST-NB-013 | 6000×4000 | 6.68 MiB |
| 8 | `NB/ST-NB-015/1786625323500-IMG_0296.JPG` | ST-NB-015 | 6000×4000 | 6.59 MiB |
| 9 | `NB/ST-NB-007/1786623114138-IMG_0304.JPG` | ST-NB-007 | 6000×4000 | 6.53 MiB |
| 10 | `NB/ST-NB-005/1786623018221-IMG_6019.JPG` | ST-NB-005 | 6000×4000 | 6.52 MiB |
| 11 | `NB/ST-NB-005/1786623042133-IMG_6019.JPG` | ST-NB-005 | 6000×4000 | 6.52 MiB |
| 12 | `NB/ST-NB-006/1786623088804-IMG_0426.JPG` | ST-NB-006 | 6000×4000 | 6.50 MiB |
| 13 | `NB/ST-NB-015/1786625331307-IMG_0460.JPG` | ST-NB-015 | 6000×4000 | 6.47 MiB |
| 14 | `NB/ST-NB-008/1786623195486-IMG_0382.JPG` | ST-NB-008 | 6000×4000 | 6.43 MiB |
| 15 | `NB/ST-NB-003/1786618738016-IMG_5945.JPG` | ST-NB-003 | 6000×4000 | 6.43 MiB |
| 16 | `NB/ST-NB-012/1786624987527-IMG_0369.JPG` | ST-NB-012 | 6000×4000 | 6.42 MiB |
| 17 | `NB/ST-NB-004/1786619083509-IMG_5966.JPG` | ST-NB-004 | 6000×4000 | 6.40 MiB |
| 18 | `NB/ST-NB-009/1786623541395-IMG_0317.JPG` | ST-NB-009 | 6000×4000 | 6.36 MiB |
| 19 | `NB/ST-NB-008/1786623506323-IMG_0523.JPG` | ST-NB-008 | 6000×4000 | 6.35 MiB |
| 20 | `NB/ST-NB-008/1786623178513-IMG_0267.JPG` | ST-NB-008 | 6000×4000 | 6.32 MiB |

Two entries (#10, #11) are the same photograph uploaded twice under different timestamps,
so part of the 520 MiB is literal duplication.

### Source size buckets

| dimensions | images |
|---|---|
| 6000×4000 | 58 |
| 1066×1600 | 51 |
| 1080×1350 | 28 |
| 768×1376 | 18 |
| 1684×2528 | 17 |
| 1536×2752 | 13 |
| everything else (≤ 5 each) | 36 |

The 58 twenty-four-megapixel files hold 351 MiB of the 520 MiB. A 24 MP frame is 6.3×
the pixels of the largest size actually served (1600 px wide), and they are the whole
reason for the gap.

## Estimate after AVIF + responsive sizing

This is measured, not assumed: 15 images (3 per collection, stratified by source weight)
were downloaded, re-encoded to AVIF at three widths with `ffmpeg`/SVT-AV1
(`crf 32`, `preset 8`, 4:2:0 8-bit), and the resulting bytes per pixel were applied back
across all 221 images using their measured dimensions (each resized to
`min(target width, source width)`).

Measured bits per pixel:

| width | AVIF bpp | (WebP `q72` for comparison) |
|---|---|---|
| 400 px | 0.83 | 0.85 |
| 800 px | 0.61 | 0.66 |
| 1600 px | 0.57 | 0.58 |

Extrapolated library size:

| deliverable | total bytes | vs. today |
|---|---|---|
| **today (originals)** | **545.5 MB** | 1.0× |
| AVIF 400 px only | 4.8 MB | 114× smaller |
| AVIF 800 px only | 13.8 MB | 40× smaller |
| AVIF 1600 px only | 29.9 MB | 18× smaller |
| **AVIF srcset 400/800/1600** | **48.6 MB (46.3 MiB)** | **11.2× smaller** |
| WebP srcset 400/800/1600 (fallback, `q72`) | 50.7 MB (48.3 MiB) | 10.8× smaller |

Per product, the full three-width AVIF set averages 0.67 MB — below what a single
original costs today.

What that means in practice:

- A storefront card grid serving 12 products at 400 px pulls ~0.2 MB of imagery instead
  of ~28 MB. The current grid is unusable on mobile data; the rebuilt one is fine.
- Keeping **only** the 1600 px AVIF as the master and generating smaller sizes on the fly
  (Cloudflare Images / R2 + a transform worker) is 29.9 MB of storage — the cheapest
  defensible target.
- Keeping the full three-width AVIF set plus a WebP fallback set is still under 100 MB,
  i.e. 5× smaller than the originals.
- Storage cost is a non-issue at these sizes; the win is transfer bytes and first paint.
- The 24 MP NB originals should be archived out of the web bucket rather than migrated
  into Medusa as product media. `crf 32` was chosen as a quality-conservative setting for
  fabric texture; if 1600 px AVIF looks soft on a retina PDP, `crf 26` roughly doubles
  these numbers and is still an order of magnitude below the originals.

Caveat: the sample is 15 images and `crf 32`/`preset 8` is one encoder setting on one
machine. Treat the 46 MiB figure as ±30%, which does not change any of the conclusions
above. Re-measure with the real pipeline once images are being re-uploaded.
