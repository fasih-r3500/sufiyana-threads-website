import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, test } from 'node:test';

process.env.MEDUSA_BACKEND_URL = 'https://store.test';
process.env.MEDUSA_PUBLISHABLE_KEY = 'pk_test_dummy';

const fixture = JSON.parse(
  await readFile(new URL('../data/fixtures/catalog.json', import.meta.url), 'utf8'),
);

const { catalogFromStore } = await import('../lib/store.js');
const {
  bestSellerRow,
  buildHomeCollections,
  homeCollectionFacts,
  newArrivalRow,
  pickBestSellers,
  trendingRow,
} = await import('../lib/home.js');
const { rankingFromPayload, readBestSellers } = await import('../lib/best-sellers.js');
const { FEATURED_POOL_SIZE, FEATURED_SIZE } = await import(
  '../lib/home-constants.js'
);

const catalog = catalogFromStore(fixture);
const MEDIA = 'https://media.sufiyanathreads.com';

/** The captured catalog plus the live store's WC26 collection and its Winter pieces. */
function winterPayload() {
  const payload = structuredClone(fixture);
  payload.collections.unshift({
    id: 'pcol_wc26',
    title: 'Winter Collection 2026',
    handle: 'wc26',
    external_id: null,
    metadata: { collection_id: 'WC26' },
  });

  const winterSkus = [
    'ST-WC26-014',
    'ST-WC26-013',
    'ST-WC26-012',
    'ST-WC26-011',
    'ST-WC26-010',
    'ST-WC26-009',
    'ST-WC26-008',
    'ST-WC26-007',
  ];
  const template = payload.products[0];
  for (const [index, sku] of winterSkus.entries()) {
    payload.products.push({
      ...structuredClone(template),
      id: `prod_winter_${sku}`,
      title: `3-Piece Suit ${sku}`,
      handle: sku.toLowerCase(),
      metadata: { source_sku: sku, source_category: '3-PIECE-SUIT' },
      collection: payload.collections[0],
      variants: [
        {
          ...structuredClone(template.variants[0]),
          sku,
          calculated_price: {
            currency_code: 'pkr',
            original_amount: 22500 - index * 500,
            calculated_amount: 22500 - index * 500,
            is_calculated_price_price_list: false,
          },
        },
      ],
    });
  }
  return payload;
}

function winterCatalog() {
  const winter = catalogFromStore(winterPayload());
  return {
    collections: winter.collections,
    products: winter.products,
    winter: winter.products.filter((product) => product.collectionId === 'WC26'),
  };
}

describe('home Featured best sellers from the store route (captain: New arrivals and Best sellers, counted from real orders)', () => {
  test('route body keeps product ids and units, most units first with route tie order', () => {
    const ranking = rankingFromPayload({
      best_sellers: [
        { product_id: 'prod_low', units: 2 },
        { product_id: 'prod_high_a', units: 9 },
        { product_id: 'prod_high_b', units: 9 },
        { product_id: 'prod_zero', units: 0 },
        { product_id: '', units: 4 },
        { product_id: 'prod_bad', units: 'many' },
      ],
      limit: 4,
      window_days: 90,
    });

    assert.deepEqual(ranking, [
      { productId: 'prod_high_a', units: 9 },
      { productId: 'prod_high_b', units: 9 },
      { productId: 'prod_low', units: 2 },
    ]);
  });

  test('ranked product ids join published catalog pieces in route order', () => {
    const products = catalog.products;
    const ranking = [
      { productId: 'prod_fixture_11', units: 12 },
      { productId: 'prod_missing', units: 8 },
      { productId: 'prod_fixture_09', units: 6 },
      { productId: 'prod_fixture_11', units: 5 },
      { productId: 'prod_fixture_07', units: 4 },
      { productId: 'prod_fixture_12', units: 3 },
    ];

    const picked = pickBestSellers(products, ranking, 4);
    assert.deepEqual(
      picked.map((product) => product.sku),
      ['ST-AT-012', 'ST-NB-001', 'ST-AC26-005', 'ST-AT-013'],
    );
  });

  test('Best sellers row is empty until four catalog pieces resolve', () => {
    const products = catalog.products;

    assert.deepEqual(
      bestSellerRow(
        products,
        [
          { productId: 'prod_fixture_11', units: 9 },
          { productId: 'prod_fixture_09', units: 8 },
          { productId: 'prod_fixture_07', units: 7 },
        ],
        4,
      ),
      [],
    );

    assert.deepEqual(
      bestSellerRow(
        products,
        [
          { productId: 'prod_fixture_11', units: 9 },
          { productId: 'prod_fixture_09', units: 8 },
          { productId: 'prod_fixture_07', units: 7 },
          { productId: 'prod_unpublished', units: 6 },
        ],
        4,
      ),
      [],
    );

    assert.deepEqual(
      bestSellerRow(
        products,
        [
          { productId: 'prod_fixture_11', units: 9 },
          { productId: 'prod_fixture_09', units: 8 },
          { productId: 'prod_fixture_07', units: 7 },
          { productId: 'prod_fixture_12', units: 6 },
        ],
        4,
      ).map((product) => product.sku),
      ['ST-AT-012', 'ST-NB-001', 'ST-AC26-005', 'ST-AT-013'],
    );
  });

  test('Best sellers row returns the full ranked pool once four pieces resolve', () => {
    const products = catalog.products;
    const ranking = [
      { productId: 'prod_fixture_11', units: 12 },
      { productId: 'prod_fixture_09', units: 8 },
      { productId: 'prod_fixture_07', units: 6 },
      { productId: 'prod_fixture_12', units: 5 },
      { productId: 'prod_fixture_10', units: 4 },
      { productId: 'prod_fixture_08', units: 2 },
    ];

    assert.deepEqual(
      bestSellerRow(products, ranking, FEATURED_POOL_SIZE).map((product) => product.sku),
      ['ST-AT-012', 'ST-NB-001', 'ST-AC26-005', 'ST-AT-013', 'ST-NB-002', 'ST-AC26-001'],
    );

    assert.deepEqual(
      bestSellerRow(products, ranking.slice(0, 3), FEATURED_POOL_SIZE),
      [],
    );
  });

  test('readBestSellers asks the store route with the limit and publishable key', async () => {
    const originalFetch = globalThis.fetch;
    const calls = [];
    globalThis.fetch = async (url, options) => {
      calls.push({ url, headers: options.headers });
      return new Response(
        JSON.stringify({
          best_sellers: [
            { product_id: 'prod_2', units: 7 },
            { product_id: 'prod_1', units: 11 },
          ],
          limit: 4,
          window_days: 90,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };

    try {
      const result = await readBestSellers(4);
      assert.equal(result.status, 'ready');
      assert.deepEqual(result.entries, [
        { productId: 'prod_1', units: 11 },
        { productId: 'prod_2', units: 7 },
      ]);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, 'https://store.test/store/best-sellers?limit=4');
      assert.equal(calls[0].headers['x-publishable-api-key'], 'pk_test_dummy');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test('a failed or missing route returns no best sellers, hiding the tab', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response('not found', { status: 404 });
    try {
      const result = await readBestSellers(4);
      assert.equal(result.status, 'unavailable');
      assert.deepEqual(result.entries, []);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('home Featured new arrivals (goal: four newest pieces from the existing new arrivals list)', () => {
  test('takes the first four pieces of the newest-first catalog', () => {
    assert.deepEqual(
      newArrivalRow(catalog.products, 4).map((product) => product.sku),
      ['ST-SC26-051', 'ST-SC26-048', 'ST-SC26-044', 'ST-MD-017'],
    );
  });

  test('Trending fallback leads with live sale discounts, skips New arrivals, then keeps catalog order', () => {
    const rows = [
      { sku: 'A', onSale: false, discount: null },
      { sku: 'B', onSale: true, discount: 30 },
      { sku: 'C', onSale: true, discount: 50 },
      { sku: 'D', onSale: false, discount: null },
      { sku: 'E', onSale: true, discount: 50 },
    ];

    assert.deepEqual(
      trendingRow(rows, 4, ['A']).map((product) => product.sku),
      ['C', 'E', 'B', 'D'],
    );

    assert.deepEqual(
      trendingRow(rows, 2, []).map((product) => product.sku),
      ['C', 'E'],
    );
  });

  test('Trending fallback over the fixture excludes the New arrivals row and fills the pool', () => {
    const arrivals = newArrivalRow(catalog.products, FEATURED_SIZE);
    const arrivalsSkus = new Set(arrivals.map((product) => product.sku));
    const trending = trendingRow(catalog.products, FEATURED_POOL_SIZE, arrivals);

    assert.equal(trending.length, catalog.products.length - arrivals.length);
    assert.equal(
      trending.some((product) => arrivalsSkus.has(product.sku)),
      false,
    );
  });
});

describe('home Collections pair and More collections (goal: counts, prices, names and order computed from the live catalog; pair skips Featured pieces; card art for every other collection)', () => {
  test('fact lines come from the collection products', () => {
    assert.equal(
      homeCollectionFacts({ onSale: true }, catalog.products.filter((p) => p.collectionId === 'SC26')),
      '3 pieces at PKR 6,500, down from PKR 13,500.',
    );
    assert.equal(
      homeCollectionFacts(
        { onSale: false },
        [{ price: 12000, salePrice: null }, { price: 7500, salePrice: null }, { price: 9900 }],
      ),
      '3 pieces, from PKR 7,500.',
    );
    assert.equal(
      homeCollectionFacts({ onSale: false }, [{ price: 9500, salePrice: null }]),
      '1 piece, from PKR 9,500.',
    );
    assert.equal(
      homeCollectionFacts(
        { onSale: true },
        [{ price: 6500, salePrice: 6500 }, { price: 6500, salePrice: null }],
      ),
      '2 pieces at PKR 6,500.',
    );
    assert.equal(homeCollectionFacts({ onSale: false }, []), '');
  });

  test('pair shows Winter then Sale, skips Featured pieces, and More lists every other collection', () => {
    const { collections, products, winter } = winterCatalog();
    const featuredProducts = [
      ...winter.slice(0, 4),
      products.find((product) => product.sku === 'ST-SC26-051'),
    ];

    const { pair, more } = buildHomeCollections({ collections, products, featuredProducts });

    assert.deepEqual(
      pair.map((entry) => entry.id),
      ['WC26', 'SC26'],
    );
    assert.deepEqual(
      pair.map((entry) => entry.name),
      ['Winter Collection 2026', 'Season End Sale'],
    );

    const [winterPair, salePair] = pair;

    assert.equal(winterPair.tag, null);
    assert.equal(winterPair.facts, '8 pieces, from PKR 19,000.');
    assert.equal(winterPair.cta, 'Shop the collection');
    assert.equal(winterPair.href, '/WC26');
    assert.deepEqual(
      winterPair.items.slice(0, 3).map((product) => product.sku),
      ['ST-WC26-010', 'ST-WC26-009', 'ST-WC26-008'],
    );
    assert.deepEqual(
      winterPair.items.map((product) => product.sku),
      ['ST-WC26-010', 'ST-WC26-009', 'ST-WC26-008', 'ST-WC26-007'],
    );
    assert.equal(winterPair.lookSrc, winter.find((p) => p.sku === 'ST-WC26-010').thumbnail);

    assert.equal(salePair.tag, 'Up to 50% off');
    assert.equal(salePair.facts, '3 pieces at PKR 6,500, down from PKR 13,500.');
    assert.equal(salePair.cta, 'Shop the sale');
    assert.equal(salePair.href, '/SC26');
    assert.deepEqual(
      salePair.items.map((product) => product.sku),
      ['ST-SC26-048', 'ST-SC26-044'],
    );
    assert.equal(
      salePair.lookSrc,
      products.find((product) => product.sku === 'ST-SC26-048').thumbnail,
    );

    assert.deepEqual(
      more.map((entry) => entry.id),
      ['AC26', 'MD', 'AT', 'NB'],
    );
    for (const entry of more) {
      assert.equal(entry.href, `/${entry.id}`);
      assert.equal(entry.art.width, 1367);
      assert.equal(entry.art.height, 2048);
      assert.match(entry.art.src, /collection-banner-/);
    }
  });

  test('a collection card from store metadata is used for More collections with the collection display name as alt', () => {
    const { collections, products } = winterCatalog();
    const banner = `${MEDIA}/collection-banner-AC26.jpg`;
    const withBanner = collections.map((collection) =>
      collection.id === 'AC26' ? { ...collection, banner } : collection,
    );

    const { more } = buildHomeCollections({
      collections: withBanner,
      products,
      featuredProducts: [],
    });
    const autumn = more.find((entry) => entry.id === 'AC26');

    assert.equal(autumn.art.src, banner);
    assert.equal(autumn.art.alt, 'Autumn Collection 2026');
    assert.equal(autumn.art.width, 1367);
    assert.equal(autumn.art.height, 2048);
  });
});

