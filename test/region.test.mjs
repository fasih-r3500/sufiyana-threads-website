import { describe, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

process.env.MEDUSA_BACKEND_URL = 'https://store.test';
process.env.MEDUSA_PUBLISHABLE_KEY = 'pk_test_dummy';

const fixture = JSON.parse(
  await readFile(new URL('../data/fixtures/catalog.json', import.meta.url), 'utf8'),
);

const { storeRegion } = await import('../lib/store.js');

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

/** The warning the explicit fallback writes, captured for assertion. */
function captureWarnings() {
  const warnings = [];
  const spy = mock.method(console, 'warn', (...args) => warnings.push(args.join(' ')));
  return { warnings, restore: () => spy.mock.restore() };
}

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

  test('no Pakistan region: the PKR region is the documented fallback, and says so', () => {
    const { warnings, restore } = captureWarnings();
    try {
      assert.equal(storeRegion([euro, uk]).id, 'reg_uk');
      assert.equal(warnings.length, 1);
      assert.match(warnings[0], /no region covers Pakistan/);
    } finally {
      restore();
    }
  });

  test('no Pakistan region and no PKR region at all: it throws instead of guessing', () => {
    assert.throws(() => storeRegion([euro]), /No region covering Pakistan/);
    assert.throws(() => storeRegion([]), /No region covering Pakistan/);
  });

  test('a region id a cart already records is kept, whichever region covers Pakistan', () => {
    assert.equal(storeRegion([pakistan, uk], { regionId: 'reg_uk' }).id, 'reg_uk');
    assert.equal(storeRegion([pakistan, uk], { regionId: 'reg_pk' }).id, 'reg_pk');
    // A recorded id the region list no longer carries is still honoured.
    assert.equal(storeRegion([pakistan], { regionId: 'reg_gone' }).id, 'reg_gone');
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

  /** Serve the region list given, and record the product request urls. */
  function stubBackend(regions) {
    const urls = [];
    const spy = mock.method(globalThis, 'fetch', async (url) => {
      urls.push(String(url));
      const { pathname } = new URL(url);
      const body =
        pathname === '/store/regions'
          ? { regions, count: regions.length }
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

  test('the offline fixture is a store whose region covers Pakistan', () => {
    const countries = fixture.regions[0].countries.map((country) => country.iso_2);
    assert.ok(countries.includes('pk'));
    assert.equal(storeRegion(fixture.regions).id, 'reg_fixture_pk');
  });
});
