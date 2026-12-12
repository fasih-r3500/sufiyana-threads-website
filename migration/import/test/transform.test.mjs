/**
 * Offline tests for the snapshot -> Medusa transform.
 *
 * These assertions run against the committed snapshot in
 * migration/p0/2026-12-11/catalog.json: no network, no database, no Medusa install.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  buildImport,
  summarizeWarnings,
  sharedStockPool,
  inventoryItemKey,
  normalizeAmount,
  absoluteImageUrl,
  productHandle,
  KNOWN_SIZES,
  DEFAULT_IMAGE_BASE,
} from '../lib/transform.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..', '..', '..')
const snapshotPath = path.join(repoRoot, 'migration/p0/2026-12-11/catalog.json')
const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'))
const payload = buildImport(snapshot, { generatedAt: '2026-12-11T00:00:00.000Z' })

const bySku = new Map(payload.products.map(p => [p.metadata.source_sku, p]))
const warningCodes = new Set(payload.warnings.map(w => w.code))
const countCode = code => payload.warnings.filter(w => w.code === code).length

test('snapshot is the committed 69-product public snapshot', () => {
  assert.equal(snapshot.products.length, 69)
  assert.equal(payload.meta.source_product_count, 69)
  assert.equal(payload.meta.imported_product_count, 69)
})

test('every snapshot product becomes exactly one Medusa product', () => {
  const ids = new Set(payload.products.map(p => p.external_id))
  assert.equal(ids.size, 69)
  for (const row of snapshot.products) {
    const product = bySku.get(row.sku)
    assert.ok(product, `missing product for ${row.sku}`)
    assert.equal(product.external_id, String(row.id))
  }
})

test('collections become categories, one per collection_id', () => {
  assert.equal(payload.categories.length, 5)
  assert.deepEqual(payload.categories.map(c => c.external_id), ['AC26', 'AT', 'MD', 'NB', 'SC26'])
  const byId = new Map(payload.categories.map(c => [c.external_id, c]))
  assert.equal(byId.get('MD').name, 'Modest Collection')
  assert.equal(byId.get('SC26').name, 'Summer Collection 2026')
  assert.equal(byId.get('NB').name, "Nabeeha's Collection")

  for (const product of payload.products) {
    assert.equal(product.categories.length, 1)
    assert.equal(product.categories[0].handle, byId.get(product.metadata.collection_id).handle)
  }
})

test('one variant per size, sizes taken verbatim from the source', () => {
  for (const row of snapshot.products) {
    const product = bySku.get(row.sku)
    assert.equal(product.variants.length, row.sizes.length, `${row.sku} variant count`)
    assert.deepEqual(
      product.options[0].values,
      row.sizes.map(s => s.toUpperCase()),
      `${row.sku} option values`
    )
    for (const [i, variant] of product.variants.entries()) {
      assert.equal(variant.options.Size, row.sizes[i].toUpperCase())
      assert.equal(variant.title, row.sizes[i].toUpperCase())
    }
  }
})

test('FREESIZE products get one variant, SC26 suits get three', () => {
  assert.equal(bySku.get('ST-MD-017').variants.length, 1)
  assert.equal(bySku.get('ST-MD-017').variants[0].options.Size, 'FREESIZE')
  const sc26 = payload.products.filter(p => p.metadata.collection_id === 'SC26')
  assert.equal(sc26.length, 13)
  for (const product of sc26) {
    assert.deepEqual(product.variants.map(v => v.options.Size), ['S', 'M', 'L'])
  }
  assert.equal(payload.meta.imported_variant_count, 56 + 13 * 3)
})

test('variant SKUs are unique and derived from the product SKU', () => {
  const seen = new Set()
  for (const product of payload.products) {
    for (const variant of product.variants) {
      assert.ok(variant.sku.startsWith(product.metadata.source_sku), `${variant.sku} prefix`)
      assert.ok(!seen.has(variant.sku), `duplicate variant SKU ${variant.sku}`)
      seen.add(variant.sku)
    }
  }
  assert.equal(seen.size, payload.meta.imported_variant_count)
})

test('handles are unique, slugged and stable', () => {
  const handles = payload.products.map(p => p.handle)
  assert.equal(new Set(handles).size, handles.length)
  assert.ok(handles.includes('st-md-017'))
  assert.equal(productHandle('ST-SC26-002'), 'st-sc26-002')
  assert.ok(!warningCodes.has('duplicate_handle'))
})

test('PKR prices are integers in major units and match the snapshot', () => {
  for (const row of snapshot.products) {
    const product = bySku.get(row.sku)
    for (const variant of product.variants) {
      const pkr = variant.prices.find(p => p.currency_code === 'pkr')
      assert.ok(pkr, `${row.sku} has no pkr price`)
      assert.equal(pkr.amount, row.price)
      assert.equal(Number.isInteger(pkr.amount), true)
    }
  }
})

test('GBP price is emitted only for the 16 NB products that carry price_uk', () => {
  const withGbp = payload.products.filter(p => p.variants.some(v => v.prices.some(x => x.currency_code === 'gbp')))
  assert.equal(withGbp.length, 16)
  for (const product of withGbp) {
    assert.equal(product.metadata.collection_id, 'NB')
    for (const variant of product.variants) {
      const gbp = variant.prices.find(p => p.currency_code === 'gbp')
      assert.equal(gbp.amount, 100)
    }
  }
  // And the other 53 are reported, not silently defaulted.
  assert.equal(countCode('missing_price_uk'), 53)
})

test('no variant carries a GBP price the snapshot does not have', () => {
  for (const row of snapshot.products) {
    if (row.price_uk != null) continue
    const product = bySku.get(row.sku)
    for (const variant of product.variants) {
      assert.equal(variant.prices.some(p => p.currency_code === 'gbp'), false)
    }
  }
})

test('sale prices become one sale price list covering the 13 SC26 products', () => {
  assert.equal(payload.price_lists.length, 1)
  const list = payload.price_lists[0]
  assert.equal(list.type, 'sale')
  assert.equal(list.prices.length, 13 * 3)
  for (const price of list.prices) {
    assert.equal(price.currency_code, 'pkr')
    assert.equal(price.amount, 6500)
    const variant = payload.products.flatMap(p => p.variants).find(v => v.sku === price.variant_sku)
    assert.ok(variant, `price list references unknown variant ${price.variant_sku}`)
    const listPrice = variant.prices.find(p => p.currency_code === 'pkr').amount
    assert.ok(price.amount < listPrice, 'sale price must be below list price')
  }
  // Only SC26 products are on sale.
  const saleSkus = new Set(list.prices.map(p => p.variant_sku.split('-').slice(0, 2).join('-')))
  assert.deepEqual([...saleSkus], ['ST-SC26'])
})

test('no sale price is emitted when sale_price >= price (guard has coverage)', () => {
  const bad = {
    products: [
      {
        ...snapshot.products[0],
        id: 900001,
        sku: 'ST-TEST-001',
        price: 5000,
        sale_price: 5000,
        sizes: ['FREESIZE'],
        images: ['MD/ST-TEST-001/x.jpeg'],
      },
    ],
  }
  const out = buildImport(bad)
  assert.equal(out.price_lists.length, 0)
  assert.ok(out.warnings.some(w => w.code === 'sale_price_not_below_price'))
})

test('inventory: ONE shared pool per product, not one pool per size', () => {
  // Exactly one inventory item per product, no matter how many sizes it has.
  assert.equal(payload.inventory_items.length, 69)
  assert.equal(payload.meta.inventory_item_count, 69)
  assert.equal(new Set(payload.inventory_items.map(i => i.key)).size, 69)
  assert.equal(payload.meta.inventory_model, 'shared-product-pool')

  for (const row of snapshot.products) {
    const product = bySku.get(row.sku)
    const pool = payload.inventory_items.find(i => i.sku === row.sku)
    assert.ok(pool, `no inventory item for ${row.sku}`)
    assert.equal(pool.key, inventoryItemKey(row.sku))
    assert.equal(pool.stocked_quantity, Math.max(0, Number(row.stock) || 0))
    assert.equal(product.metadata.inventory_item_key, pool.key)
    // Every variant of the product points at that one item, so the sizes share the pool.
    for (const variant of product.variants) {
      assert.equal(variant.inventory_items.length, 1)
      assert.equal(variant.inventory_items[0].inventory_item_key, pool.key)
      assert.equal(variant.inventory_items[0].required_quantity, 1)
    }
    // No per-size quantity survives anywhere in the payload.
    for (const variant of product.variants) assert.equal('inventory_quantity' in variant, false)
  }
})

test('inventory: all three sizes of an SC26 suit draw on the same single unit', () => {
  const product = bySku.get('ST-SC26-002')
  const keys = product.variants.map(v => v.inventory_items[0].inventory_item_key)
  assert.deepEqual(keys, ['inv:ST-SC26-002', 'inv:ST-SC26-002', 'inv:ST-SC26-002'])
  assert.equal(new Set(keys).size, 1, 'three sizes must not get three pools')
  const pool = payload.inventory_items.find(i => i.key === 'inv:ST-SC26-002')
  assert.equal(pool.stocked_quantity, 1)
  assert.deepEqual(pool.metadata.shared_across_sizes, ['S', 'M', 'L'])
  assert.equal(pool.metadata.source_product_id, 23)
  // Selling the S therefore drops availability for M and L too: one pool, one number.
  const sc26Variants = payload.products
    .filter(p => p.metadata.collection_id === 'SC26')
    .flatMap(p => p.variants)
  assert.equal(sc26Variants.length, 39)
  assert.equal(new Set(sc26Variants.map(v => v.inventory_items[0].inventory_item_key)).size, 13)
})

test('inventory: the pool is clamped to a non-negative integer and never split', () => {
  assert.equal(sharedStockPool(1), 1)
  assert.equal(sharedStockPool('7'), 7)
  assert.equal(sharedStockPool(0), 0)
  assert.equal(sharedStockPool(-5), 0)
  assert.equal(sharedStockPool(null), 0)
  assert.equal(sharedStockPool(undefined), 0)
  assert.equal(sharedStockPool(2.9), 2)

  const out = buildImport({
    products: [
      { ...snapshot.products[0], id: 900010, sku: 'ST-TEST-010', stock: 7, sizes: ['S', 'M', 'L'] },
    ],
  })
  assert.equal(out.inventory_items.length, 1)
  assert.equal(out.inventory_items[0].stocked_quantity, 7)
  const keys = out.products[0].variants.map(v => v.inventory_items[0].inventory_item_key)
  assert.deepEqual(keys, ['inv:ST-TEST-010', 'inv:ST-TEST-010', 'inv:ST-TEST-010'])
  assert.equal(out.warnings.filter(w => /stock/.test(w.code)).length, 0)
})

test('zero-stock products are imported, not dropped, and reported', () => {
  const zero = payload.products.filter(p => p.metadata.stock_total_source === 0)
  assert.equal(zero.length, 31)
  assert.equal(countCode('zero_stock'), 31)
  for (const product of zero) {
    const pool = payload.inventory_items.find(i => i.key === product.metadata.inventory_item_key)
    assert.equal(pool.stocked_quantity, 0)
  }
  // The whole of NB and AT are at zero stock: still present, still reviewable.
  assert.equal(zero.filter(p => p.metadata.collection_id === 'NB').length, 16)
  assert.equal(zero.filter(p => p.metadata.collection_id === 'AT').length, 14)
})

test('negative stock never survives into inventory', () => {
  const out = buildImport({
    products: [{ ...snapshot.products[0], id: 900002, sku: 'ST-TEST-002', stock: -3, sizes: ['S', 'M'] }],
  })
  assert.ok(out.warnings.some(w => w.code === 'negative_stock'))
  assert.equal(out.inventory_items.length, 1)
  assert.equal(out.inventory_items[0].stocked_quantity, 0)
  // Both sizes still share the one pool.
  assert.equal(new Set(out.products[0].variants.map(v => v.inventory_items[0].inventory_item_key)).size, 1)
})

test('all 221 images are carried across as absolute URLs, in source order', () => {
  assert.equal(payload.meta.imported_image_count, 221)
  for (const row of snapshot.products) {
    const product = bySku.get(row.sku)
    assert.equal(product.images.length, row.images.length)
    assert.deepEqual(product.metadata.image_paths_source, row.images)
    assert.deepEqual(
      product.images.map(i => i.url),
      row.images.map(p => DEFAULT_IMAGE_BASE + p)
    )
    assert.equal(product.thumbnail, DEFAULT_IMAGE_BASE + row.images[0])
    for (const image of product.images) {
      assert.ok(image.url.startsWith('https://'), 'image url must be absolute')
      assert.ok(image.url.includes('/storage/v1/object/public/product-images/'))
      assert.ok(!image.url.includes(' '), 'no spaces in image urls')
    }
  }
})

test('image base is configurable and path shapes are preserved exactly', () => {
  const custom = buildImport(snapshot, { imageBase: 'https://cdn.example.com/media' })
  const nb = custom.products.find(p => p.metadata.source_sku === 'ST-NB-013')
  assert.ok(nb.images[0].url.startsWith('https://cdn.example.com/media/NB/ST-NB-013/'))
  // Mixed-case extensions and WhatsApp filenames must survive untouched.
  const original = snapshot.products.find(p => p.sku === 'ST-NB-013').images[0]
  assert.equal(nb.images[0].url, 'https://cdn.example.com/media/' + original)
  assert.equal(absoluteImageUrl('/a/b.jpg', 'https://x.test/'), 'https://x.test/a/b.jpg')
})

test('no product is missing images, and blank descriptions are reported', () => {
  assert.equal(payload.products.filter(p => p.images.length === 0).length, 0)
  assert.ok(!warningCodes.has('no_images'))
  assert.equal(countCode('empty_description'), 8)
  for (const product of payload.products) {
    if (product.description === null) assert.equal(product.metadata.collection_id, 'SC26')
  }
})

test('titles are derived from category + SKU and flagged as derived', () => {
  const md = bySku.get('ST-MD-017')
  assert.equal(md.title, 'Dupatta ST-MD-017')
  assert.equal(md.metadata.title_is_derived, true)
  assert.equal(bySku.get('ST-AT-001').title, '3-Piece Suit ST-AT-001')
  assert.equal(bySku.get('ST-SC26-002').title, '2-Piece Suit ST-SC26-002')
})

test('source ratings are kept in metadata only, never as review data', () => {
  for (const product of payload.products) {
    assert.equal('rating' in product, false)
    assert.equal('review_count' in product, false)
    assert.equal(typeof product.metadata.rating_source, 'number')
  }
  const rated = payload.products.filter(p => p.metadata.rating_source !== 0)
  assert.equal(rated.length, 7)
})

test('product type comes from category, categories come from collections', () => {
  assert.equal(bySku.get('ST-MD-017').type.value, 'DUPATTA')
  assert.equal(bySku.get('ST-MD-017').categories[0].handle, 'md')
  assert.equal(bySku.get('ST-AC26-001').type.value, '3-PIECE-SUIT')
})

test('size vocabulary is validated, unknown values warn and are kept', () => {
  assert.ok(KNOWN_SIZES.includes('FREESIZE'))
  assert.ok(!warningCodes.has('unknown_size'))
  const out = buildImport({
    products: [{ ...snapshot.products[0], id: 900003, sku: 'ST-TEST-003', sizes: ['Free Size', '4XL'] }],
  })
  assert.equal(out.warnings.filter(w => w.code === 'unknown_size').length, 2)
  assert.deepEqual(out.products[0].options[0].values, ['FREE SIZE', '4XL'])
})

test('amounts are normalized, never NaN, never negative', () => {
  assert.equal(normalizeAmount(6500), 6500)
  assert.equal(normalizeAmount('13499'), 13499)
  assert.equal(normalizeAmount(12.345), 12.35)
  assert.equal(normalizeAmount(0), null)
  assert.equal(normalizeAmount(-1), null)
  assert.equal(normalizeAmount(null), null)
  assert.equal(normalizeAmount('abc'), null)
  const out = buildImport({ products: [{ ...snapshot.products[0], id: 900004, sku: 'ST-TEST-004', price: 0, sale_price: null }] })
  assert.deepEqual(out.products[0].variants[0].prices, [])
  assert.ok(out.warnings.some(w => w.code === 'missing_price'))
})

test('a row with no SKU is skipped with a warning instead of crashing', () => {
  const out = buildImport({ products: [{ ...snapshot.products[0], id: 900005, sku: '' }] })
  assert.equal(out.products.length, 0)
  assert.equal(out.warnings[0].code, 'missing_sku')
})

test('output is deterministic: same snapshot in, byte-identical JSON out', () => {
  const a = JSON.stringify(buildImport(snapshot, { generatedAt: 'x' }))
  const shuffled = { products: [...snapshot.products].reverse() }
  const b = JSON.stringify(buildImport(shuffled, { generatedAt: 'x' }))
  assert.equal(a, b)
})

test('meta records the known gap instead of hiding it', () => {
  assert.equal(payload.meta.incomplete.hidden_sc26_rows, true)
  assert.match(payload.meta.incomplete.note, /69 products/)
  assert.match(payload.meta.incomplete.note, /authenticated export/)
  assert.equal(payload.meta.amount_units, 'major')
  // SC26 is the collection with the gap: 13 visible, 38 SKU numbers in 1..51 unaccounted for.
  const visible = payload.products
    .filter(p => p.metadata.collection_id === 'SC26')
    .map(p => Number(p.metadata.source_sku.split('-').pop()))
    .sort((x, y) => x - y)
  assert.equal(visible.length, 13)
  let missing = 0
  for (let n = 1; n <= 51; n += 1) if (!visible.includes(n)) missing += 1
  assert.equal(missing, 38)
})

test('warning summary is grouped and sorted', () => {
  const summary = summarizeWarnings(payload.warnings)
  assert.deepEqual(
    summary.map(s => s.code),
    [...summary.map(s => s.code)].sort((a, b) => a.localeCompare(b))
  )
  const byCode = new Map(summary.map(s => [s.code, s.count]))
  assert.equal(byCode.get('missing_price_uk'), 53)
  assert.equal(byCode.get('zero_stock'), 31)
  assert.equal(byCode.get('empty_description'), 8)
  assert.equal(byCode.get('sale_price_not_below_price'), undefined)
  assert.equal(byCode.get('negative_stock'), undefined)
  assert.equal(summary.reduce((sum, s) => sum + s.count, 0), payload.warnings.length)
})

test('every product is publishable-shaped for Medusa v2', () => {
  for (const product of payload.products) {
    assert.ok(['published', 'draft'].includes(product.status))
    assert.equal(product.options.length, 1)
    assert.equal(product.options[0].title, 'Size')
    assert.ok(product.variants.length >= 1)
    for (const variant of product.variants) {
      assert.equal(variant.manage_inventory, true)
      assert.equal(variant.allow_backorder, false)
      assert.equal(variant.inventory_items.length, 1)
      assert.match(variant.inventory_items[0].inventory_item_key, /^inv:ST-/)
      assert.ok(variant.title)
      assert.ok(variant.sku)
      assert.ok(Array.isArray(variant.prices))
      for (const price of variant.prices) {
        assert.match(price.currency_code, /^[a-z]{3}$/)
        assert.ok(Number.isFinite(price.amount) && price.amount > 0)
      }
    }
  }
})

test('no secret-looking value leaks into the import payload', () => {
  const text = JSON.stringify(payload)
  for (const pattern of [/sk_live_/, /sk_test_/, /service_role/, /eyJhbGciOi/, /AKIA[0-9A-Z]{16}/, /postgres(ql)?:\/\/[^"]*@/]) {
    assert.equal(pattern.test(text), false, `payload matched ${pattern}`)
  }
})
