# Medusa rebuild — deploy README

Everything needed to run the P0 build the moment credentials arrive. Nothing here has
been deployed, nothing has been migrated, and no credential value is committed anywhere
in this repository.

```
migration/
├── README.md                 # this file
├── COOLIFY.md                # the later Hetzner/Coolify move
├── medusa/
│   ├── Dockerfile            # multi-stage Medusa v2 image
│   ├── fly.toml              # Fly template — placeholders only, zero secrets
│   ├── .env.example          # every variable by name, dummy values only
│   └── .dockerignore
├── import/
│   ├── build-import.mjs      # snapshot -> Medusa-shaped JSON (offline)
│   ├── lib/transform.mjs     # the transform itself (pure functions)
│   ├── test/transform.test.mjs
│   └── package.json          # zero dependencies; `npm test` runs node --test
└── p0/2026-12-11/            # frozen catalog snapshot + audits + credentials checklist
```

## 1. Run the import tests

The import tool is plain Node (no dependencies, no install step) and works offline
against the committed snapshot.

```sh
cd migration/import
npm test              # or: node --test "migration/import/test/*.test.mjs" from the repo root
```

Requires Node 20 or newer (`node --version`). 37 tests, no network, no database.
They read `migration/p0/2026-12-11/catalog.json` and assert against it, so a change to
the transform that breaks an invariant fails the suite rather than the live store.

## 2. Produce the import payload

```sh
node migration/import/build-import.mjs \
  --snapshot migration/p0/2026-12-11/catalog.json \
  --out /tmp/medusa-import.json \
  --summary
```

Flags: `--currency` (default `pkr`), `--uk-currency` (default `gbp`), `--image-base`,
`--generated-at`, `--strict` (exit 1 on any warning), `--summary` (warning counts on
stderr).

What it emits, and the decisions baked into it:

- **Products**: one per snapshot row. `external_id` is the legacy product id, `handle`
  is the slugged SKU, `title` is derived from category + SKU and flagged
  `metadata.title_is_derived: true` because the source has no name field.
- **Options**: a single `Size` option. `FREESIZE` products get one variant, the 13 SC26
  suits get `S`/`M`/`L`. Unknown size strings warn instead of being dropped.
- **Prices**: in **major currency units** (Medusa v2 `BigNumber` style — `6500` means
  PKR 6,500.00, `100` means £100.00), never cents/pence. PKR for all 69 products; GBP
  only for the 16 NB products that actually have `price_uk`. The 53 products with no UK
  price get no GBP price and a `missing_price_uk` warning — nothing is converted or guessed.
- **Sale prices**: become one `price_lists` entry of `type: "sale"` with 39 entries
  (13 SC26 products × 3 sizes). A sale price that is not below list price is refused.
- **Inventory**: one **shared pool per product**, not one pool per size. The source has a
  single stock number for the whole product, so the payload carries exactly one inventory
  item per product (`inventory_items`, key `inv:<SKU>`, `stocked_quantity` from `stock`) and
  every size variant references that same key. All sizes therefore report the same
  availability, and a sale in any size decrements the pool for all of them. Nothing is
  split across sizes: an even split or a first-size split would invent data the snapshot
  does not have. `manage_inventory: true`, `allow_backorder: false`, `required_quantity: 1`.
  Offline we have no Medusa ids, so the importer creates each inventory item once and
  substitutes its id in every variant of that product.
- **Categories**: from `collection_id` (5 categories, handles `md`, `ac26`, `sc26`, `nb`,
  `at`), with `collection_name` as the display name.
- **Images**: 221 image paths, preserved byte-for-byte and prefixed with `--image-base`.
  Mixed-case extensions and WhatsApp filenames are untouched, because the storage key is
  case-sensitive.
- **Warnings**: 92 entries, grouped by code by `--summary` (`missing_price_uk` 53,
  `zero_stock` 31, `empty_description` 8). `meta.incomplete` records that the public
  endpoint only exposes 69 products and that the ~47 hidden SC26 rows require an
  authenticated export.

## 3. Create the Medusa project

Once the credentials land:

```sh
npx create-medusa-app@latest sufiyana-medusa   # picks Postgres + Redis from env
cp migration/medusa/Dockerfile migration/medusa/.dockerignore migration/medusa/fly.toml \
   migration/medusa/.env.example sufiyana-medusa/    # then edit .env
```

Then load the products:

```sh
node migration/import/build-import.mjs --out /tmp/medusa-import.json --strict || true
# Import order, once an admin exists:
#   1. `inventory_items`  -> create ONE inventory item per product (Admin API /admin/inventory-items)
#   2. `products`         -> POST /admin/products, one array, with each variant's
#                            inventory_items[] pointing at the id created in step 1
#   3. `price_lists`      -> POST /admin/price-lists for the SC26 sale prices
# The payload carries `inventory_item_key` (`inv:<SKU>`) because no Medusa ids exist yet;
# resolve that key to the real inventory_item_id when the import runs.
```

The import has **not** been run against a live Medusa — there is no database yet. The
payload shape and its tests are the deliverable; wiring it to real HTTP calls is P1.

Likewise the Dockerfile has never been built: there is no Medusa v2 project in this repo
for it to build, and `docker` is not required to review or test anything above. The first
`docker build` happens on the day the app exists — expect to adjust the build script name
(`build`) if `create-medusa-app` chose a different one.

## 4. Deploy to Fly

```sh
cd sufiyana-medusa
fly launch --no-deploy --copy-config --name sufiyana-medusa   # uses the fly.toml template
fly secrets import < .env                                     # encrypted, never committed
fly deploy
fly logs
```

`fly.toml` template points at a single `shared-cpu-1x` / **1 GB** machine. That is double
the 512 MB the free allowance covers, at roughly **$1.70 more per month** at the rates
quoted for this project — the 1 GB is deliberate (admin panel plus worker in one process,
and headroom for image work), not an oversight. Drop to 512 MB only if the machine is
measured to be comfortable. `auto_stop_machines = "off"` keeps the API warm for the
storefront.

Migrations run as the release step (`[deploy] release_command = "npx medusa db:migrate"`),
once per deploy, before the new version takes traffic. They are deliberately **not** in the
container `CMD`, so two machines can never race. Nothing has been migrated yet.

### Variables

Every name is listed in `migration/medusa/.env.example` with a dummy value:

| Group | Variables |
|---|---|
| Core | `NODE_ENV`, `PORT`, `MEDUSA_WORKER_MODE`, `MEDUSA_BACKEND_URL`, `MEDUSA_ADMIN_ONBOARDING_TYPE` |
| Database | `DATABASE_URL` (Neon pooled, `?sslmode=require`) |
| Redis | `REDIS_URL` (`rediss://`, Upstash) |
| Secrets | `JWT_SECRET`, `COOKIE_SECRET` — `openssl rand -hex 32`, two different values |
| CORS | `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS` |
| Storage | `MEDUSA_FILE_PROVIDER`, `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_PUBLIC_URL`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FILE_URL` |
| Payments | `STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` |
| Email | `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` |
| Import | `IMPORT_CURRENCY`, `IMPORT_UK_CURRENCY`, `IMPORT_IMAGE_BASE` |

R2 is S3-compatible, so the provider is `s3` with the endpoint pointed at the account;
both spellings are listed because the R2 console names them `R2_*` and Medusa's file
provider reads `S3_*`. Set both from the same token.

### How to keep secrets out of git

- `.gitignore` ignores `.env*`; `.env.example` is force-included and contains only dummies.
- `fly.toml` has no `[env]` credential — only CORS origins, ports and mode flags.
- The container never receives a secret at build time; the Dockerfile has no `ARG`/`ENV`
  holding one.
- `fly secrets import < .env` reads a local, gitignored file. `fly secrets set NAME=value`
  works the same way.
- Nothing under `migration/p0/` contains a credential: it is public catalog data, public
  image HEAD results and a list of *names*.

## 5. Order of operations on the day

1. Generate `JWT_SECRET` / `COOKIE_SECRET`, create the Neon database, Upstash Redis, the
   R2 bucket + token, and the Stripe test keys — see
   `migration/p0/2026-12-11/credentials-checklist.md`.
2. `fly secrets import < .env`, then `fly deploy`. The release step creates the schema.
3. Create the first admin user, then run the product import.
4. Re-upload images through the R2 pipeline (see
   `migration/p0/2026-12-11/image-weight-audit.md`: 520 MiB of originals become ~46 MiB of
   AVIF at three widths) and rewrite `IMPORT_IMAGE_BASE` before the real import.
5. Only then point the storefront at the new API.
