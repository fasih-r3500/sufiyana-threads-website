import { after, before, describe, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setImmediate as tick } from 'node:timers/promises';

const fixture = JSON.parse(
  await readFile(new URL('../data/fixtures/catalog.json', import.meta.url), 'utf8'),
);

process.env.MEDUSA_BACKEND_URL = 'https://store.test';
process.env.MEDUSA_PUBLISHABLE_KEY = 'pk_test_dummy';

const bySku = (catalog, sku) => catalog.products.find((product) => product.sku === sku);

describe('catalog reader on the captured Store API fixture', async () => {
  const { catalogFromStore } = await import('../lib/store.js');
  const catalog = catalogFromStore(fixture);

  test('every collection comes from the store collection and counts its members', () => {
    const collections = Object.fromEntries(
      catalog.collections.map((collection) => [collection.id, collection]),
    );
    assert.deepEqual(Object.keys(collections).sort(), ['AC26', 'AT', 'MD', 'NB', 'SC26']);
    assert.equal(collections.SC26.href, '/SC26');
    assert.equal(collections.SC26.name, 'Summer Collection 2026');
    assert.equal(collections.SC26.onSale, true);
    assert.equal(collections.MD.onSale, false);
  });

  test('each collection counts the members captured in the fixture', () => {
    const counts = Object.fromEntries(
      catalog.collections.map((collection) => [collection.id, collection.productCount]),
    );
    // Hand-counted from data/fixtures/catalog.json.
    assert.deepEqual(counts, { SC26: 3, MD: 3, AC26: 2, NB: 2, AT: 2 });
  });

  test('the breadcrumb label is the collection title, or its display rename', () => {
    const md = catalog.collections.find((collection) => collection.id === 'MD');
    assert.equal(bySku(catalog, 'ST-MD-017').collectionDisplayName, md.name);
    assert.notEqual(md.name, 'MD');
    assert.equal(bySku(catalog, 'ST-SC26-051').collectionDisplayName, 'Season End Sale');
  });

  test('a product resolves on its own collection page and nowhere else', async () => {
    const { belongsToCollection } = await import('../lib/store.js');
    const product = bySku(catalog, 'ST-SC26-051');

    assert.equal(product.collectionId, 'SC26');
    for (const collection of catalog.collections) {
      const isMember = belongsToCollection(product, collection.id);
      assert.equal(isMember, collection.id === 'SC26');
    }
  });

  test('a backorderable product with an empty pool is made to order, not sold out', () => {
    const product = bySku(catalog, 'ST-MD-017');
    assert.equal(product.stock, 0);
    assert.equal(product.madeToOrder, true);
    assert.equal(product.soldOut, false);
  });

  test('a product with an empty pool and no backorder is sold out', () => {
    const product = bySku(catalog, 'ST-SC26-044');
    assert.equal(product.stock, 0);
    assert.equal(product.madeToOrder, false);
    assert.equal(product.soldOut, true);
  });

  test('prices are the PKR region amounts, with the sale price list applied', () => {
    const product = bySku(catalog, 'ST-SC26-051');
    assert.equal(product.price, 13500);
    assert.equal(product.salePrice, 6500);
    assert.equal(product.discount, 51);
    assert.equal(product.collectionId, 'SC26');
    assert.deepEqual(product.sizes, ['S', 'M', 'L']);
    assert.equal(product.category, '2-PIECE-SUIT');
    assert.deepEqual(product.images, ['/sample/sc26-051-1.jpg', '/sample/sc26-051-2.jpg']);
  });

  test('a confirmed hijab description line sets the product kind to HIJAB despite a stale source category', () => {
    const product = bySku(catalog, 'ST-MD-017');
    assert.equal(product.subtitle, 'Beige paisley cotton silk hijab');
    assert.equal(product.category, 'HIJAB');
  });

  test('a stale Dupatta or Kurti source category keeps its kind when the line does not end in hijab', () => {
    const payload = structuredClone(fixture);
    const dupatta = payload.products.find((entry) => entry.metadata.source_sku === 'ST-SC26-051');
    dupatta.metadata.source_category = 'DUPATTA';
    const kurti = payload.products.find((entry) => entry.metadata.source_sku === 'ST-SC26-048');
    kurti.metadata.source_category = 'KURTI';
    const mapped = catalogFromStore(payload);

    assert.equal(bySku(mapped, 'ST-SC26-051').category, 'DUPATTA');
    assert.equal(bySku(mapped, 'ST-SC26-048').category, 'KURTI');
  });
});

describe('a product with no collection', async () => {
  const { catalogFromStore, findProduct } = await import('../lib/store.js');
  const { productPath } = await import('../lib/display.js');
  const payload = structuredClone(fixture);
  const loose = payload.products.find((product) => product.metadata.source_sku === 'ST-NB-001');
  loose.collection = null;
  const catalog = catalogFromStore(payload);

  test('is linked under /shop/<sku> and resolves there by SKU alone', () => {
    const product = bySku(catalog, 'ST-NB-001');
    assert.equal(productPath(product), '/shop/ST-NB-001');
    assert.equal(findProduct(catalog.products, 'shop', 'ST-NB-001'), product);
    assert.equal(findProduct(catalog.products, 'NB', 'ST-NB-001'), null);
  });

  test('no product path has an empty segment', () => {
    for (const product of catalog.products) {
      const path = productPath(product);
      assert.ok(!path.includes('//'), path);
      assert.equal(findProduct(catalog.products, path.split('/')[1], product.sku), product);
    }
  });

  test('a collection product resolves only under its own collection', () => {
    assert.equal(findProduct(catalog.products, 'SC26', 'ST-SC26-051')?.sku, 'ST-SC26-051');
    assert.equal(findProduct(catalog.products, 'sc26', 'st-sc26-051')?.sku, 'ST-SC26-051');
    assert.equal(findProduct(catalog.products, 'MD', 'ST-SC26-051'), null);
  });
});

describe('featured sale list (store helper, no longer rendered by the home page)', async () => {
  const { catalogFromStore, featuredSaleProducts } = await import('../lib/store.js');
  const soldOutSku = 'ST-SC26-051';
  const payload = structuredClone(fixture);
  for (const product of payload.products) {
    if (product.metadata.source_sku !== soldOutSku) continue;
    for (const variant of product.variants) variant.inventory_quantity = 0;
  }
  const catalog = catalogFromStore(payload);

  test('a sold-out sale piece never reaches the featured list', () => {
    const soldOut = bySku(catalog, soldOutSku);
    assert.equal(soldOut.onSale, true);
    assert.equal(soldOut.soldOut, true);

    const featured = featuredSaleProducts(catalog.products, 8).map((product) => product.sku);
    assert.deepEqual(featured, ['ST-SC26-048']);
  });

  test('when every sale piece is sold out the featured list is empty', () => {
    const products = catalog.products.filter((product) => product.sku !== 'ST-SC26-048');
    assert.deepEqual(featuredSaleProducts(products, 8), []);
  });
});

describe('store cache when the backend stops answering', () => {
  let backendUp = true;
  let collectionsUp = true;
  let calls = 0;

  before(() => {
    mock.timers.enable({ apis: ['Date'], now: 0 });
    mock.method(globalThis, 'fetch', async (url) => {
      calls += 1;
      if (!backendUp) throw new Error('backend suspended');
      const { pathname } = new URL(url);
      if (pathname === '/store/collections') {
        if (!collectionsUp) throw new Error('collections timed out');
        return { ok: true, status: 200, json: async () => ({ collections: fixture.collections }) };
      }
      const body =
        pathname === '/store/regions'
          ? { regions: fixture.regions }
          : { products: fixture.products, count: fixture.products.length };
      return { ok: true, status: 200, json: async () => body };
    });
  });

  after(() => {
    mock.timers.reset();
    mock.restoreAll();
  });

  test('an expired catalog keeps being served when the refresh fails', async () => {
    const { readStoreCatalog } = await import('../lib/store.js?warm');

    const first = await readStoreCatalog();
    assert.equal(first.status, 'ready');
    assert.equal(first.products.length, fixture.products.length);

    backendUp = false;
    mock.timers.tick(61 * 60 * 1000);
    const callsBefore = calls;

    const stale = await readStoreCatalog();
    assert.equal(stale.status, 'ready');
    assert.equal(stale.products.length, fixture.products.length);

    await tick();
    await tick();
    assert.ok(calls > callsBefore, 'a refresh was attempted');

    const afterFailure = await readStoreCatalog();
    assert.equal(afterFailure.status, 'ready');
    assert.equal(afterFailure.products.length, fixture.products.length);
  });

  test('a failed collections read keeps the last good catalog', async () => {
    backendUp = true;
    const { readStoreCatalog } = await import('../lib/store.js?collections');
    const first = await readStoreCatalog();
    assert.equal(first.collections.length, 5);

    collectionsUp = false;
    mock.timers.tick(61 * 60 * 1000);
    await readStoreCatalog();
    await tick();
    await tick();

    const afterFailure = await readStoreCatalog();
    assert.equal(afterFailure.collections.length, 5);
    collectionsUp = true;
  });

  test('a cold start with the backend down reports unavailable', async () => {
    backendUp = false;
    const { readStoreCatalog } = await import('../lib/store.js?cold');
    const result = await readStoreCatalog();
    assert.equal(result.status, 'unavailable');
    assert.deepEqual(result.products, []);
  });
});

describe('arrival order (New Arrival carousel, grids, "Newest First")', async () => {
  const { catalogFromStore } = await import('../lib/store.js');
  const payload = structuredClone(fixture);
  const [older, newer, importedOnly] = payload.products;
  older.metadata.source_created_at = '2025-01-10T00:00:00Z';
  older.created_at = '2026-11-01T00:00:00Z';
  newer.metadata.source_created_at = '2026-08-01T00:00:00Z';
  newer.created_at = '2026-11-01T00:00:00Z';
  importedOnly.created_at = '2026-03-01T00:00:00Z';
  payload.products = [older, importedOnly, newer];

  test('products are ordered by original creation date, newest first, not import time', () => {
    const skus = catalogFromStore(payload).products.map((product) => product.sku);
    assert.deepEqual(skus, [
      newer.metadata.source_sku,
      importedOnly.metadata.source_sku,
      older.metadata.source_sku,
    ]);
  });
});
