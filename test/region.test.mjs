import { describe, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

process.env.MEDUSA_BACKEND_URL = 'https://store.test';
process.env.MEDUSA_PUBLISHABLE_KEY = 'pk_test_dummy';

const fixture = JSON.parse(
  await readFile(new URL('../data/fixtures/catalog.json', import.meta.url), 'utf8'),
);

const { storeRegion, NoPakistanRegionError } = await import('../lib/store.js');

/** A Medusa region as `GET /store/regions` returns it (countries expanded). */
const region = (id, name, currency, iso2) => ({
  id,
  name,
  currency_code: currency,
  countries: iso2.map((code) => ({ iso_2: code })),
});

// The approved store: both regions use PKR, only one of them covers Pakistan.
const uk = region('reg_uk', 'United Kingdom', 'pkr', ['gb']);
const pakistan = region('reg_pk', 'Pakistan', 'pkr', ['pk']);
const euro = region('reg_eu', 'Europe', 'eur', ['de']);

describe('the region that prices the storefront', () => {
  test('the Pakistan region wins when another region also uses PKR — backend order first', () => {
    assert.equal(storeRegion([uk, pakistan]).id, 'reg_pk');
  });

  test('the Pakistan region wins when another region also uses PKR — backend order second', () => {
    assert.equal(storeRegion([pakistan, uk]).id, 'reg_pk');
  });

  test('a single PKR region is unchanged: it is still the region (it covers Pakistan)', () => {
    assert.equal(storeRegion([pakistan]).id, 'reg_pk');
    assert.equal(storeRegion([pakistan]).currency_code, 'pkr');
  });

  test('a region covering several countries, including Pakistan, is the region', () => {
    const southAsia = region('reg_sa', 'South Asia', 'pkr', ['pk', 'in', 'bd']);
    assert.equal(storeRegion([uk, southAsia]).id, 'reg_sa');
  });

  test('country matching ignores case in the ISO code', () => {
    const upper = region('reg_upper', 'Pakistan', 'pkr', ['PK']);
    assert.equal(storeRegion([uk, upper]).id, 'reg_upper');
  });

  test('no region covers Pakistan: it throws instead of picking a PKR region', () => {
    assert.throws(() => storeRegion([euro, uk]), NoPakistanRegionError);
    assert.throws(() => storeRegion([euro]), NoPakistanRegionError);
    assert.throws(() => storeRegion([]), NoPakistanRegionError);
  });

  test('regions listed without countries: it throws rather than guessing from currency', () => {
    const bare = ({ countries, ...rest }) => rest;
    assert.throws(() => storeRegion([bare(uk), bare(pakistan)]), NoPakistanRegionError);
  });
});

describe('the catalog asks the store for the Pakistan region', () => {
  const product = (id, sku) => ({
    id,
    handle: sku.toLowerCase(),
    title: sku,
    thumbnail: null,
    images: [],
    collection: null,
    metadata: { source_sku: sku },
    options: [],
    variants: [
      {
        id: `${id}_v`,
        sku,
        inventory_quantity: 3,
        allow_backorder: false,
        calculated_price: {
          currency_code: 'pkr',
          calculated_amount: 2500,
          original_amount: 2500,
          is_calculated_price_price_list: false,
        },
      },
    ],
  });

  /**
   * Serve the region list given, and record the request urls. Like a backend
   * whose default projection omits relations, regions carry `countries` only
   * when the request names `*countries` in `fields`.
   */
  function stubBackend(regions) {
    const urls = [];
    const spy = mock.method(globalThis, 'fetch', async (url) => {
      urls.push(String(url));
      const { pathname, searchParams } = new URL(url);
      const withCountries = (searchParams.get('fields') ?? '').split(',').includes('*countries');
      const served = withCountries ? regions : regions.map(({ countries, ...rest }) => rest);
      const body =
        pathname === '/store/regions'
          ? { regions: served, count: served.length }
          : pathname === '/store/collections'
            ? { collections: [], count: 0 }
            : { products: [product('prod_1', 'ST-TEST-001')], count: 1 };
      return { ok: true, status: 200, json: async () => body };
    });
    return { urls, restore: () => spy.mock.restore() };
  }

  const productRegion = (urls) => {
    const requested = urls.find((url) => new URL(url).pathname === '/store/products');
    return new URL(requested).searchParams.get('region_id');
  };

  test('with two PKR regions the products are priced through the Pakistan one', async () => {
    const { readStoreCatalog } = await import('../lib/store.js?regions-uk-first');
    const backend = stubBackend([uk, pakistan]);
    try {
      const catalog = await readStoreCatalog();
      assert.equal(productRegion(backend.urls), 'reg_pk');
      assert.equal(catalog.products[0].price, 2500);
    } finally {
      backend.restore();
    }
  });

  test('the Pakistan region is used however the backend orders the regions', async () => {
    const { readStoreCatalog } = await import('../lib/store.js?regions-pk-first');
    const backend = stubBackend([pakistan, uk]);
    try {
      await readStoreCatalog();
      assert.equal(productRegion(backend.urls), 'reg_pk');
    } finally {
      backend.restore();
    }
  });

  test('with no Pakistan region no products are priced and the catalog is unavailable', async () => {
    const { readStoreCatalog } = await import('../lib/store.js?regions-no-pk');
    const backend = stubBackend([uk]);
    try {
      const catalog = await readStoreCatalog();
      assert.equal(catalog.status, 'unavailable');
      assert.match(catalog.error, /No store region covers Pakistan/);
      const productRequests = backend.urls.filter(
        (url) => new URL(url).pathname === '/store/products',
      );
      assert.equal(productRequests.length, 0);
    } finally {
      backend.restore();
    }
  });

  test('the offline fixture is a store whose region covers Pakistan', () => {
    const countries = fixture.regions[0].countries.map((country) => country.iso_2);
    assert.ok(countries.includes('pk'));
    assert.equal(storeRegion(fixture.regions).id, 'reg_fixture_pk');
  });
});
