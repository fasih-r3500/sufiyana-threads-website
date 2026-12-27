// The request: reuse what the website reads from the shop for an hour (one product's reviews a
// day), so browsing stops using up the database's monthly transfer; let one secret clear it at
// once; keep the last good catalogue and never keep a failed read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

process.env.MEDUSA_BACKEND_URL = 'https://store.test';
process.env.MEDUSA_PUBLISHABLE_KEY = 'pk_test_dummy';

const { readStoreCatalog } = await import('../lib/store.js');
const { readReviews } = await import('../lib/reviews.js');
const { readBestSellers } = await import('../lib/best-sellers.js');
const { readSiteImages } = await import('../lib/site-images.js');
const { CACHE_TAGS } = await import('../lib/shop-cache.js');
const { refreshAllowed } = await import('../lib/refresh-secret.js');

const { regions, collections, products } = JSON.parse(
  readFileSync(new URL('../data/fixtures/catalog.json', import.meta.url), 'utf8'),
);
const bodies = {
  '/store/regions': { regions },
  '/store/collections': { collections },
  '/store/products': { products, count: products.length },
};

test('every shop read is reused for its time and carries a tag the refresh route clears', async (t) => {
  const reads = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const { pathname, search } = new URL(url);
    reads.push([pathname, search, options.next]);
    return Response.json(bodies[pathname] ?? {});
  });

  await readStoreCatalog();
  await readReviews({ limit: 8 });
  await readReviews({ sku: 'ST-SC26-051' });
  await readBestSellers(4);
  await readSiteImages();

  const seen = reads.map(([path, search, next]) => [
    path === '/store/reviews' ? path + search : path,
    next.revalidate,
    next.tags,
  ]);
  assert.deepEqual(seen.sort(), [
    ['/store/best-sellers', 3600, [CACHE_TAGS.bestSellers]],
    ['/store/collections', 3600, [CACHE_TAGS.catalog]],
    ['/store/products', 3600, [CACHE_TAGS.catalog]],
    ['/store/regions', 3600, [CACHE_TAGS.catalog]],
    ['/store/reviews?limit=8', 3600, [CACHE_TAGS.reviews]],
    ['/store/reviews?sku=ST-SC26-051', 86400, [CACHE_TAGS.reviews]],
    ['/store/site-images', 3600, [CACHE_TAGS.siteImages]],
  ]);
});

// The stand-in saves nothing, so what it serves next is what a cleared Data Cache would.
test('a cleared copy shows after a minute, and a failed read is never kept', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-27T00:00:00Z') });
  const read = (await import('../lib/store.js?memory-copy')).readStoreCatalog;
  let served = products;
  let status = 500;
  t.mock.method(globalThis, 'fetch', async (url) => {
    const { pathname } = new URL(url);
    const body = pathname === '/store/products' ? { products: served, count: served.length } : bodies[pathname];
    return Response.json(body, { status });
  });

  assert.equal((await read()).status, 'unavailable');
  status = 200;
  assert.equal((await read()).products.length, products.length, 'a failed read is not kept');

  served = products.slice(1);
  t.mock.timers.tick(59_000);
  assert.equal((await read()).products.length, products.length);
  t.mock.timers.tick(2_000);
  assert.equal((await read()).products.length, products.length - 1);

  status = 500;
  t.mock.timers.tick(61_000);
  const during = await read();
  assert.equal(during.status, 'ready');
  assert.equal(during.products.length, products.length - 1);
});

test('only the configured secret clears the saved reads, and with none set nothing does', () => {
  assert.equal(refreshAllowed('Bearer s3cret-value', 's3cret-value'), true);
  assert.equal(refreshAllowed('Bearer wrong', 's3cret-value'), false);
  assert.equal(refreshAllowed(null, 's3cret-value'), false);
  for (const unset of [undefined, '']) {
    assert.equal(refreshAllowed('Bearer ', unset), false);
    assert.equal(refreshAllowed('Bearer undefined', unset), false);
    assert.equal(refreshAllowed(null, unset), false);
  }
});
