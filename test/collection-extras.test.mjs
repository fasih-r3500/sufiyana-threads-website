import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, test } from 'node:test';

const { parseBannerImage, parseSizeChart, resolveSizeChart } = await import(
  '../lib/collection-extras.js'
);
const { collectionBannerArt, collectionCardArt } = await import('../lib/collections.js');
const { catalogFromStore, collectionsPath, COLLECTION_FIELDS } = await import('../lib/store.js');

const fixture = JSON.parse(
  await readFile(new URL('../data/fixtures/catalog.json', import.meta.url), 'utf8'),
);

const MEDIA = 'https://media.sufiyanathreads.com';

/** One valid chart, in the exact shape the importer writes. */
const collectionChart = () => ({
  scope: 'collection',
  unit: 'inches',
  caption: 'Garment measurements in inches',
  sizes: ['Small', 'Medium', 'Large'],
  rows: [
    { label: 'Chest', values: [20, 21, 23] },
    { label: 'Shirt length', values: ['30–36', '30–36', '31–36'] },
  ],
});

describe('collection banner metadata is untrusted input', () => {
  test('a URL on the configured media host is accepted as written', () => {
    assert.equal(
      parseBannerImage(`${MEDIA}/collection-banner-WC26.jpg`),
      `${MEDIA}/collection-banner-WC26.jpg`,
    );
  });

  test('surrounding whitespace is trimmed', () => {
    assert.equal(
      parseBannerImage(`  ${MEDIA}/collection-banner-WC26.jpg  `),
      `${MEDIA}/collection-banner-WC26.jpg`,
    );
  });

  test('a bare bucket URL is pointed at the media host first, like product photography', () => {
    assert.equal(
      parseBannerImage('https://pub-example123.r2.dev/collection-banner-WC26.jpg'),
      `${MEDIA}/collection-banner-WC26.jpg`,
    );
  });

  test('any other host is rejected so next/image can never be handed a broken source', () => {
    assert.equal(parseBannerImage('https://cdn.example.com/banner.jpg'), null);
    assert.equal(parseBannerImage('https://sufiyanathreads.com/collection-banner-WC26.jpg'), null);
  });

  test('a non-https URL, a bare origin and non-strings are rejected', () => {
    assert.equal(parseBannerImage('http://media.sufiyanathreads.com/banner.jpg'), null);
    assert.equal(parseBannerImage(`${MEDIA}/`), null);
    assert.equal(parseBannerImage('not a url'), null);
    assert.equal(parseBannerImage(''), null);
    assert.equal(parseBannerImage('   '), null);
    assert.equal(parseBannerImage(null), null);
    assert.equal(parseBannerImage(undefined), null);
    assert.equal(parseBannerImage(42), null);
  });
});

describe('size chart metadata is validated before rendering', () => {
  test('a valid chart is kept, with numbers rendered as their text', () => {
    const chart = parseSizeChart(collectionChart());

    assert.equal(chart.scope, 'collection');
    assert.equal(chart.unit, 'inches');
    assert.equal(chart.caption, 'Garment measurements in inches');
    assert.deepEqual(chart.sizes, ['Small', 'Medium', 'Large']);
    assert.deepEqual(chart.rows, [
      { label: 'Chest', values: ['20', '21', '23'] },
      { label: 'Shirt length', values: ['30–36', '30–36', '31–36'] },
    ]);
  });

  test('an absent caption, unit or scope stays absent instead of becoming a blank panel', () => {
    const chart = parseSizeChart({
      sizes: ['S'],
      rows: [{ label: 'Chest', values: [20] }],
    });

    assert.equal(chart.caption, null);
    assert.equal(chart.unit, null);
    assert.equal(chart.scope, null);
  });

  test('an unknown scope does not change how the chart renders', () => {
    const chart = parseSizeChart({ ...collectionChart(), scope: 'something-else' });
    assert.equal(chart.scope, null);
    assert.equal(chart.rows.length, 2);
  });

  test('anything malformed yields null, never a partial or empty chart', () => {
    const valid = collectionChart();
    const malformed = [
      null,
      undefined,
      'chart',
      [],
      {},
      { ...valid, sizes: [] },
      { ...valid, sizes: ['S', ''] },
      { ...valid, sizes: 'S,M,L' },
      { ...valid, rows: [] },
      { ...valid, rows: [null] },
      { ...valid, rows: [{ values: [20, 21, 23] }] },
      { ...valid, rows: [{ label: '  ', values: [20, 21, 23] }] },
      { ...valid, rows: [{ label: 'Chest', values: [20, 21] }] },
      { ...valid, rows: [{ label: 'Chest', values: [20, 21, 23, 24] }] },
      { ...valid, rows: [{ label: 'Chest', values: [20, 21, null] }] },
      { ...valid, rows: [{ label: 'Chest', values: [20, 21, { size: 23 }] }] },
    ];

    for (const value of malformed) {
      assert.equal(parseSizeChart(value), null, JSON.stringify(value));
    }
  });
});

describe('product chart wins over the collection chart', () => {
  const productChart = {
    scope: 'product',
    unit: 'cm',
    caption: 'This piece runs long',
    sizes: ['One size'],
    rows: [{ label: 'Length', values: [140] }],
  };

  test('the product chart is used when both exist', () => {
    const chart = resolveSizeChart(
      { size_chart: productChart },
      { size_chart: collectionChart() },
    );
    assert.equal(chart.scope, 'product');
    assert.deepEqual(chart.sizes, ['One size']);
  });

  test('the collection chart is used when the product has none', () => {
    const chart = resolveSizeChart({}, { size_chart: collectionChart() });
    assert.deepEqual(chart.sizes, ['Small', 'Medium', 'Large']);
  });

  test('a malformed product chart falls back to a valid collection chart', () => {
    const chart = resolveSizeChart(
      { size_chart: { sizes: [] } },
      { size_chart: collectionChart() },
    );
    assert.deepEqual(chart.sizes, ['Small', 'Medium', 'Large']);
  });

  test('no chart anywhere means no chart at all', () => {
    assert.equal(resolveSizeChart({}, {}), null);
    assert.equal(resolveSizeChart(undefined, undefined), null);
  });
});

describe('the home-grid card image follows the metadata banner', () => {
  // The WC26 banner the importer publishes measures 1367 x 2048: a portrait.
  const WC26 = {
    id: 'WC26',
    name: 'Winter Collection 2026',
    banner: `${MEDIA}/collection-banner-WC26.jpg`,
    bannerSize: { width: 1367, height: 2048 },
  };

  test('a banner is used with the collection title as its alternative text', () => {
    const art = collectionCardArt(WC26);

    assert.equal(art.src, `${MEDIA}/collection-banner-WC26.jpg`);
    assert.equal(art.alt, 'Winter Collection 2026');
    assert.equal(art.width, 1367);
    assert.equal(art.height, 2048);
    assert.equal(art.blurDataURL, null);
  });

  test('a banner wins over the artwork committed for the same collection id', () => {
    const art = collectionCardArt({
      id: 'SC26',
      name: 'Season End Sale',
      banner: `${MEDIA}/collection-banner-WC26.jpg`,
      bannerSize: { width: 1367, height: 2048 },
    });

    assert.equal(art.src, `${MEDIA}/collection-banner-WC26.jpg`);
  });

  test('a banner whose shape is unknown keeps the artwork rather than guessing a shape', () => {
    // AC26 ships artwork, so an unmeasurable banner falls back to it instead of laying the
    // image out at some other collection's frame.
    const withArtwork = collectionCardArt({
      id: 'AC26',
      name: 'Autumn Collection 2026',
      banner: `${MEDIA}/collection-banner-unknown.jpg`,
      bannerSize: null,
    });
    assert.equal(withArtwork.src, '/collection-banner-AC26.png');

    // WC26 has no artwork, so an unmeasurable banner leaves it without a card, as before.
    const withoutArtwork = collectionCardArt({
      id: 'WC26',
      name: 'Winter Collection 2026',
      banner: `${MEDIA}/collection-banner-unknown.jpg`,
      bannerSize: null,
    });
    assert.equal(withoutArtwork, null);
  });

  test('without a banner the existing artwork is untouched', () => {
    const art = collectionCardArt({ id: 'AC26', name: 'Autumn Collection 2026', banner: null });

    assert.equal(art.src, '/collection-banner-AC26.png');
    assert.equal(art.alt, 'Autumn Collection 2026');
    assert.ok(art.blurDataURL);
  });

  test('neither a banner nor artwork means the collection has no card, as before', () => {
    assert.equal(collectionCardArt({ id: 'WC26', name: 'Winter Collection 2026' }), null);
    assert.equal(collectionCardArt(null), null);
  });
});

describe('the collection page banner declares the banner\'s own shape', () => {
  // The WC26 banner the importer publishes (media host) measures 1367 x 2048: a portrait.
  const WC26 = {
    id: 'WC26',
    name: 'Winter Collection 2026',
    banner: `${MEDIA}/collection-banner-WC26.jpg`,
    bannerSize: { width: 1367, height: 2048 },
  };

  test('the page banner declares the published portrait size', () => {
    const art = collectionBannerArt(WC26);
    assert.equal(art.src, WC26.banner);
    assert.equal(art.alt, 'Winter Collection 2026');
    assert.equal(art.width, 1367);
    assert.equal(art.height, 2048);
  });

  test('a landscape banner is declared landscape, not squeezed into a portrait', () => {
    const art = collectionBannerArt({ ...WC26, bannerSize: { width: 2400, height: 900 } });

    assert.equal(art.width, 2400);
    assert.equal(art.height, 900);
    assert.ok(art.width > art.height);
  });

  test('the page banner and the home card declare the same shape', () => {
    const page = collectionBannerArt(WC26);
    const card = collectionCardArt(WC26);
    assert.equal(page.width * card.height, card.width * page.height);
  });

  test('no metadata banner means no page banner, even with shipped artwork', () => {
    assert.equal(collectionBannerArt({ id: 'AC26', name: 'Autumn Collection 2026', banner: null }), null);
    assert.equal(collectionBannerArt(null), null);
  });

  test('a banner whose shape is unknown renders no banner instead of a guessed one', () => {
    assert.equal(collectionBannerArt({ ...WC26, bannerSize: null }), null);
    assert.equal(collectionBannerArt({ ...WC26, bannerSize: undefined }), null);
  });
});

describe('the catalog carries the metadata to the pages', () => {
  const payload = structuredClone(fixture);
  const collection = payload.collections.find((entry) => entry.handle === 'sc26');
  collection.metadata = {
    ...(collection.metadata ?? {}),
    collection_id: 'SC26',
    banner_image: `${MEDIA}/collection-banner-WC26.jpg`,
    size_chart: collectionChart(),
  };
  // The store returns the same collection record on the product too (PRODUCT_FIELDS uses
  // `*collection`), which is where the product page reads its collection chart from.
  for (const product of payload.products) {
    if (product.collection?.handle !== 'sc26') continue;
    product.collection.metadata = {
      ...(product.collection.metadata ?? {}),
      banner_image: collection.metadata.banner_image,
      size_chart: collectionChart(),
    };
  }

  // One product overrides the collection chart; another carries malformed metadata.
  const overriding = payload.products.find(
    (product) => product.metadata?.source_sku === 'ST-SC26-051',
  );
  overriding.metadata.size_chart = {
    scope: 'product',
    unit: 'cm',
    sizes: ['One size'],
    rows: [{ label: 'Length', values: [140] }],
  };
  const malformed = payload.products.find(
    (product) => product.metadata?.source_sku === 'ST-SC26-048',
  );
  malformed.metadata.size_chart = { sizes: [], rows: [] };

  // A collection with no valid presentation data keeps the fallback.
  const plain = payload.collections.find((entry) => entry.handle === 'md');
  plain.metadata = {
    ...(plain.metadata ?? {}),
    banner_image: 'https://cdn.example.com/banner.jpg',
    size_chart: { sizes: ['S'], rows: [{ label: 'Chest', values: [] }] },
  };

  const catalog = catalogFromStore(payload);
  const byCollection = (id) => catalog.collections.find((entry) => entry.id === id);
  const bySku = (sku) => catalog.products.find((product) => product.sku === sku);

  test('the collection view carries its banner', () => {
    const sc26 = byCollection('SC26');
    assert.equal(sc26.banner, `${MEDIA}/collection-banner-WC26.jpg`);
  });

  test('a product chart overrides the collection chart', () => {
    const product = bySku('ST-SC26-051');
    assert.equal(product.sizeChart.scope, 'product');
    assert.deepEqual(product.sizeChart.sizes, ['One size']);
  });

  test('a product without a chart inherits the collection chart', () => {
    const product = bySku('ST-SC26-044');
    assert.deepEqual(product.sizeChart.sizes, ['Small', 'Medium', 'Large']);
  });

  test('a malformed product chart does not hide the collection chart', () => {
    const product = bySku('ST-SC26-048');
    assert.deepEqual(product.sizeChart.sizes, ['Small', 'Medium', 'Large']);
  });

  test('a collection with malformed metadata renders no banner and no chart', () => {
    const md = byCollection('MD');
    assert.equal(md.banner, null);
    assert.equal(bySku('ST-MD-017').sizeChart, null);
  });
});

describe('the collections request carries the metadata the pages read', () => {
  test('the collections request asks for metadata and external_id', () => {
    // Oracle: the live store's own responses, measured 2026-12-13. Plain
    // `GET /store/collections?limit=100` answers
    // `created_at,external_id,handle,id,title,updated_at` with no `metadata` key at all — the
    // importer's banner and size chart are simply absent — while the same request with this
    // field list answers `metadata` on every collection. Without these fields the WC26 banner
    // and chart vanish from the storefront entirely, so the request is what the pages depend on.
    const path = collectionsPath();

    assert.match(path, /^\/store\/collections\?/);
    for (const field of ['metadata', 'external_id', 'handle', 'title', 'id']) {
      assert.ok(
        COLLECTION_FIELDS.split(',').includes(field),
        `the collection request must ask for ${field}`,
      );
    }
    assert.match(path, /fields=[^&]*metadata/);
  });

  test('a collection record without the metadata field renders no banner and no chart', () => {
    // The shape the plain response actually has (no `metadata` key), which is why the request
    // asks for the field instead of trusting the default projection.
    const payload = structuredClone(fixture);
    for (const entry of payload.collections) delete entry.metadata;
    const catalog = catalogFromStore(payload);

    assert.ok(catalog.collections.length > 0);
    for (const entry of catalog.collections) {
      assert.equal(entry.banner, null);
    }
    for (const product of catalog.products) {
      assert.equal(product.sizeChart, null);
    }
  });
});
