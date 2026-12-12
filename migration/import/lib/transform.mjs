/**
 * Snapshot -> Medusa-shaped import payload.
 *
 * Pure functions only: no network, no database, no filesystem beyond what the caller
 * passes in. Given the same snapshot it always produces the same output, which is what
 * makes the tests meaningful.
 *
 * Snapshot shape (see migration/p0/2026-12-11/catalog.json):
 *   { products: [{ id, created_at, collection_name, price, price_uk, sku, description,
 *                  category, rating, review_count, images, sizes, collection_id, stock,
 *                  sale_price }] }
 *
 * Medusa shape emitted here (Medusa v2 create-products input, plus a price-list block
 * for sale prices):
 *   { meta, categories: [{ handle, name, external_id, is_active, metadata }],
 *     products: [{ external_id, handle, title, description, status, thumbnail,
 *                  images: [{ url }], options: [{ title, values }],
 *                  categories: [{ handle }], metadata,
 *                  variants: [{ title, sku, manage_inventory, allow_backorder,
 *                               inventory_items: [{ inventory_item_key,
 *                                                   required_quantity }],
 *                               options: { Size }, prices: [...] }] }],
 *     inventory_items: [{ key, sku, title, stocked_quantity }],
 *     price_lists: [{ title, description, type, status, prices: [{ variant_sku,
 *                     currency_code, amount }] }],
 *     warnings: [...] }
 *
 * Inventory is ONE shared pool per product, not one pool per size. The source has a
 * single stock number for the whole product, so every size variant of a product
 * references the same `inventory_item_key`; a sale in any size decrements the pool for
 * all of them. Offline we cannot know Medusa's UUIDs, so the payload carries a stable
 * key (`inv:<SKU>`) in `inventory_item_key` / `inventory_items[].key` and the importer
 * creates the inventory item once and puts its id in every variant's
 * `inventory_items[].inventory_item_id`.
 *
 * Price amounts are emitted in **major currency units** (Medusa v2 `BigNumber` style:
 * 6500 means 6500.00 PKR, 100 means £100.00), not cents/pence.
 */

export const DEFAULT_IMAGE_BASE =
  'https://kafuzagkxrwfflshmfhk.supabase.co/storage/v1/object/public/product-images/'

export const SIZE_OPTION_TITLE = 'Size'

/** Sizes we accept from the source. Anything else is a warning, never silently passed on. */
export const KNOWN_SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'FREESIZE']

/** Collection id -> display name, from the snapshot's own collection_name values. */
export const COLLECTION_NAMES = {
  MD: 'Modest Collection',
  AC26: 'Autumn Collection 2026',
  SC26: 'Summer Collection 2026',
  NB: "Nabeeha's Collection",
  AT: 'Artisan Collection',
}

export const DEFAULTS = {
  currency: 'pkr',
  ukCurrency: 'gbp',
  imageBase: DEFAULT_IMAGE_BASE,
  /** Collections whose products are published rather than left as drafts. */
  publishedCollections: ['MD', 'AC26', 'SC26', 'NB', 'AT'],
  /** Products with stock 0 are still created; only their status can be affected. */
  draftWhenOutOfStock: false,
  generatedAt: null,
}

/** Stable, database-independent key for a product's single shared inventory pool. */
export function inventoryItemKey(sku) {
  return `inv:${String(sku).toUpperCase()}`
}

const CATEGORY_TITLES = {
  DUPATTA: 'Dupatta',
  KURTI: 'Kurti',
  '2-PIECE-SUIT': '2-Piece Suit',
  '3-PIECE-SUIT': '3-Piece Suit',
}

export function slugify(value) {
  return String(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** `ST-MD-017` -> `st-md-017`. Stable, unique per product, safe as a Medusa handle. */
export function productHandle(sku) {
  return slugify(sku)
}

export function categoryTitle(category) {
  return CATEGORY_TITLES[category] || String(category).replace(/-/g, ' ')
}

/**
 * The snapshot has no product name. Do not invent marketing copy: build a title out of
 * the two facts the row actually carries and flag it as derived.
 */
export function derivedTitle(product) {
  return `${categoryTitle(product.category)} ${product.sku}`
}

export function absoluteImageUrl(path, imageBase = DEFAULTS.imageBase) {
  const base = imageBase.endsWith('/') ? imageBase : imageBase + '/'
  return base + String(path).replace(/^\/+/, '')
}

/** Integer major-unit amount, or null when the source has no usable price. */
export function normalizeAmount(value) {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.round(n * 100) / 100
}

/**
 * The source keeps one stock number for the whole product, so the import keeps one
 * inventory pool for the whole product: every size variant references the same
 * inventory item, and a sale of any size lowers the pool for all of them.
 *
 * This returns that pool. It is deliberately not a per-size split — inventing a
 * distribution across sizes would be inventing data the snapshot does not contain.
 */
export function sharedStockPool(stock) {
  const total = Math.trunc(Number(stock) || 0)
  return Math.max(0, total)
}

function variantSku(product, size) {
  const base = String(product.sku).toUpperCase()
  const sizeToken = String(size).toUpperCase().replace(/[^A-Z0-9]/g, '')
  return `${base}-${sizeToken}`
}

/**
 * @param {{products: Array<object>}} snapshot parsed catalog.json
 * @param {object} [options] overrides for DEFAULTS
 * @returns {{meta: object, categories: Array, products: Array, price_lists: Array, warnings: Array}}
 */
export function buildImport(snapshot, options = {}) {
  const opts = { ...DEFAULTS, ...options }
  if (!snapshot || !Array.isArray(snapshot.products)) {
    throw new TypeError('snapshot must be an object with a products array')
  }

  const warnings = []
  const categories = []
  const seenCategories = new Set()
  const products = []
  const inventoryItems = []
  const usedHandles = new Map()
  const priceListPrices = []

  // Deterministic order regardless of the order the API happened to return rows in.
  const rows = [...snapshot.products].sort((a, b) => {
    if (a.collection_id !== b.collection_id) return String(a.collection_id).localeCompare(String(b.collection_id))
    return String(a.sku).localeCompare(String(b.sku), 'en', { numeric: true })
  })

  for (const row of rows) {
    const sku = String(row.sku || '').toUpperCase()
    if (!sku) {
      warnings.push({ code: 'missing_sku', product_id: row.id, message: 'row has no SKU; skipped' })
      continue
    }

    const collectionId = String(row.collection_id || '').toUpperCase()
    if (!seenCategories.has(collectionId)) {
      seenCategories.add(collectionId)
      categories.push({
        handle: slugify(collectionId),
        name: row.collection_name || COLLECTION_NAMES[collectionId] || collectionId,
        external_id: collectionId,
        is_active: true,
        metadata: { source: 'collection_id', collection_id: collectionId },
      })
    }

    let handle = productHandle(sku)
    if (usedHandles.has(handle)) {
      // Two rows with the same SKU would collide in Medusa; keep both, tell the operator.
      usedHandles.set(handle, usedHandles.get(handle) + 1)
      handle = `${handle}-${usedHandles.get(handle)}`
      warnings.push({ code: 'duplicate_handle', sku, message: `duplicate SKU in snapshot; handle suffixed to ${handle}` })
    } else {
      usedHandles.set(handle, 1)
    }

    const sizes = Array.isArray(row.sizes) && row.sizes.length ? row.sizes.map(s => String(s).toUpperCase()) : []
    if (sizes.length === 0) {
      warnings.push({ code: 'missing_sizes', sku, message: 'no sizes recorded; importing a single default variant' })
      sizes.push('FREESIZE')
    }
    for (const size of sizes) {
      if (!KNOWN_SIZES.includes(size)) {
        warnings.push({ code: 'unknown_size', sku, size, message: `size "${size}" is outside the known vocabulary; imported as-is` })
      }
    }

    const images = (row.images || []).map(path => absoluteImageUrl(path, opts.imageBase))
    if (images.length === 0) {
      warnings.push({ code: 'no_images', sku, message: 'product has no images; thumbnail left empty' })
    }

    const amount = normalizeAmount(row.price)
    if (amount === null) {
      warnings.push({ code: 'missing_price', sku, message: 'no usable price; variant imported without a price' })
    }
    const saleAmount = normalizeAmount(row.sale_price)
    if (saleAmount !== null && amount !== null && saleAmount >= amount) {
      warnings.push({
        code: 'sale_price_not_below_price',
        sku,
        message: `sale_price ${saleAmount} >= price ${amount}; sale price not imported`,
      })
    }

    const ukAmount = normalizeAmount(row.price_uk)
    if (ukAmount === null) {
      warnings.push({ code: 'missing_price_uk', sku, collection_id: collectionId, message: 'no UK price; GBP price omitted' })
    }

    if (Number(row.stock) < 0) {
      warnings.push({ code: 'negative_stock', sku, message: `stock ${row.stock} is negative; clamped to 0` })
    }
    if (Number(row.stock) === 0) {
      warnings.push({ code: 'zero_stock', sku, collection_id: collectionId, message: 'product is out of stock; imported with 0 inventory' })
    }
    if (!String(row.description || '').trim()) {
      warnings.push({ code: 'empty_description', sku, message: 'description is blank in the source' })
    }

    const stockedQuantity = sharedStockPool(row.stock)
    const poolKey = inventoryItemKey(sku)

    const variants = sizes.map(size => {
      const prices = []
      if (amount !== null) prices.push({ currency_code: opts.currency, amount })
      if (ukAmount !== null) prices.push({ currency_code: opts.ukCurrency, amount: ukAmount })
      const variant = {
        title: size,
        sku: variantSku(row, size),
        manage_inventory: true,
        allow_backorder: false,
        // Every size of this product points at the SAME inventory item: one shared
        // pool, so a sale in any size decrements what all sizes can sell.
        inventory_items: [{ inventory_item_key: poolKey, required_quantity: 1 }],
        options: { [SIZE_OPTION_TITLE]: size },
        prices,
      }
      return variant
    })

    if (saleAmount !== null && amount !== null && saleAmount < amount) {
      for (const variant of variants) {
        priceListPrices.push({
          variant_sku: variant.sku,
          currency_code: opts.currency,
          amount: saleAmount,
        })
      }
    }

    const published = opts.publishedCollections.includes(collectionId)
    const status = !published || (opts.draftWhenOutOfStock && Number(row.stock) === 0) ? 'draft' : 'published'

    inventoryItems.push({
      key: poolKey,
      sku,
      title: derivedTitle({ ...row, sku }),
      // One pool for the whole product: the snapshot's single stock number.
      stocked_quantity: stockedQuantity,
      required_quantity: 1,
      metadata: {
        source: 'sufiyanathreads.com/api/catalog',
        source_product_id: row.id,
        collection_id: collectionId,
        shared_across_sizes: sizes,
      },
    })

    products.push({
      external_id: String(row.id),
      handle,
      title: derivedTitle({ ...row, sku }),
      subtitle: null,
      description: String(row.description || '').trim() || null,
      status,
      thumbnail: images[0] || null,
      images: images.map(url => ({ url })),
      options: [{ title: SIZE_OPTION_TITLE, values: sizes }],
      categories: [{ handle: slugify(collectionId) }],
      type: { value: row.category ? String(row.category) : null },
      metadata: {
        source: 'sufiyanathreads.com/api/catalog',
        source_product_id: row.id,
        source_sku: sku,
        collection_id: collectionId,
        collection_name: row.collection_name || COLLECTION_NAMES[collectionId] || null,
        source_category: row.category || null,
        source_created_at: row.created_at || null,
        price_uk_source: row.price_uk ?? null,
        sale_price_source: row.sale_price ?? null,
        stock_total_source: Number(row.stock) || 0,
        inventory_item_key: poolKey,
        inventory_model: 'shared-product-pool',
        title_is_derived: true,
        rating_source: row.rating ?? 0,
        review_count_source: row.review_count ?? 0,
        image_paths_source: row.images || [],
      },
      variants,
    })
  }

  const price_lists = priceListPrices.length
    ? [
        {
          title: 'Summer Collection 2026 — sale',
          description:
            'Sale prices carried over from the legacy catalog (sale_price < price). Generated from the snapshot; not a marketing campaign.',
          type: 'sale',
          status: 'active',
          prices: priceListPrices,
        },
      ]
    : []

  const meta = {
    generated_at: opts.generatedAt || null,
    generator: 'migration/import/build-import.mjs',
    source_endpoint: 'https://sufiyanathreads.com/api/catalog',
    source_product_count: snapshot.products.length,
    imported_product_count: products.length,
    imported_variant_count: products.reduce((sum, p) => sum + p.variants.length, 0),
    imported_image_count: products.reduce((sum, p) => sum + p.images.length, 0),
    category_count: categories.length,
    inventory_item_count: inventoryItems.length,
    currency: opts.currency,
    uk_currency: opts.ukCurrency,
    amount_units: 'major',
    inventory_model: 'shared-product-pool',
    inventory_model_note:
      'One inventory item per product. Every size variant of a product references the same ' +
      'inventory_item_key, so all sizes report the same availability and a sale in any size ' +
      'decrements the pool for all of them. The importer creates each inventory item once and ' +
      'substitutes its id in every variant of that product.',
    image_base: opts.imageBase,
    incomplete: {
      hidden_sc26_rows: true,
      note:
        'The public catalog endpoint exposes 69 products. Roughly 47 hidden SC26 rows are not ' +
        'reachable without an authenticated export and are absent from this import. Nothing here ' +
        'infers their contents.',
    },
    warning_count: warnings.length,
  }

  return { meta, categories, products, inventory_items: inventoryItems, price_lists, warnings }
}

/** Stable, sorted warnings: same snapshot + options => same manifest. */
export function summarizeWarnings(warnings) {
  const byCode = new Map()
  for (const warning of warnings) {
    const entry = byCode.get(warning.code) || { code: warning.code, count: 0, skus: [] }
    entry.count += 1
    if (warning.sku) entry.skus.push(warning.sku)
    byCode.set(warning.code, entry)
  }
  return [...byCode.values()].sort((a, b) => a.code.localeCompare(b.code))
}
