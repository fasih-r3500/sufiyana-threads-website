import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { describe, test } from 'node:test';

const { catalogFromStore } = await import('../lib/store.js');
const { collectionKinds, collectionBannerCopy } = await import('../lib/collection-banner.js');
const { buildHeroSlides } = await import('../lib/hero.js');
const { COLLECTION_PHONE_PHOTOS, COLLECTION_WIDE_PHOTOS } = await import(
  '../lib/collections.js'
);

const fixture = JSON.parse(
  await readFile(new URL('../data/fixtures/catalog.json', import.meta.url), 'utf8'),
);
const catalog = catalogFromStore(fixture);
const productsOf = (id) => catalog.products.filter((product) => product.collectionId === id);

describe('collection kinds and banner sentence from product data', () => {
  test('2-piece and 3-piece suits group together before kurtis', () => {
    const products = [
      { category: '2-PIECE-SUIT' },
      { category: '3-PIECE-SUIT' },
      { category: '3-PIECE-SUIT' },
      { category: 'KURTI' },
      { category: 'KURTI' },
    ];
    assert.equal(collectionKinds(products), '2-piece and 3-piece suits and kurtis');
  });

  test('one kurti takes a, and dupattas stay plural even when the kurti comes first', () => {
    const products = [
      { category: 'KURTI' },
      ...Array.from({ length: 16 }, () => ({ category: 'DUPATTA' })),
    ];
    assert.equal(collectionKinds(products), 'dupattas and a kurti');
  });

  test('the fixture Autumn collection is one kind and missing categories yield no kinds', () => {
    assert.equal(collectionKinds(productsOf('AC26')), '3-piece suits');
    assert.equal(collectionKinds([]), '');
  });

  test('confirmed hijab description lines make the Modest pieces hijabs in the banner', () => {
    const md = catalog.collections.find((collection) => collection.id === 'MD');
    const products = productsOf('MD');
    const copy = collectionBannerCopy({
      ...md,
      name: 'Modest Collection',
      products,
      onSale: false,
    });

    assert.equal(collectionKinds(products), 'hijabs');
    assert.equal(copy.line, 'Hijabs, hand embroidered. 3 pieces from PKR 8,900.');
    assert.doesNotMatch(copy.line, /dupatta|kurti/i);
  });

  test('a non-sale banner states kinds, count and lowest price from the products', () => {
    const ac26 = catalog.collections.find((collection) => collection.id === 'AC26');
    const copy = collectionBannerCopy({
      ...ac26,
      name: 'Autumn Collection 2026',
      products: productsOf('AC26'),
    });

    assert.equal(copy.breadcrumb, 'Home / Collections / Autumn Collection 2026');
    assert.equal(copy.name, 'Autumn Collection 2026');
    assert.equal(copy.tag, null);
    assert.equal(copy.line, '3-piece suits, hand embroidered. 2 pieces from PKR 18,500.');
  });

  test('the sale banner shows the lowest current price and the previous lowest price', () => {
    const sc26 = catalog.collections.find((collection) => collection.id === 'SC26');
    const copy = collectionBannerCopy({
      ...sc26,
      name: 'Season End Sale',
      products: productsOf('SC26'),
      onSale: true,
    });

    assert.equal(copy.tag, 'Up to 50% off');
    assert.equal(
      copy.line,
      '2-piece and 3-piece suits, hand embroidered. 3 pieces at PKR 6,500, down from PKR 13,500.',
    );
  });

  test('changing prices in the catalog changes the banner sentence', () => {
    const sc26 = catalog.collections.find((collection) => collection.id === 'SC26');
    const products = productsOf('SC26').map((product) => ({
      ...product,
      price: 16000,
      salePrice: 7200,
    }));
    const copy = collectionBannerCopy({ ...sc26, products, onSale: true });

    assert.equal(
      copy.line,
      '2-piece and 3-piece suits, hand embroidered. 3 pieces at PKR 7,200, down from PKR 16,000.',
    );
  });
});

describe('three home hero slides in fixed order', () => {
  test('slide words, links, tag and shipped photos match the accepted design', () => {
    const slides = buildHeroSlides(catalog.collections, catalog.products);

    assert.deepEqual(
      slides.map((slide) => slide.id),
      ['WC26', 'SC26', 'AC26'],
    );
    assert.deepEqual(
      slides.map((slide) => slide.heading),
      ['Winter Collection 2026', 'Season End Sale', 'Autumn Collection 2026'],
    );
    assert.deepEqual(
      slides.map((slide) => slide.cta),
      ['Shop the collection', 'Shop the sale', 'Shop the collection'],
    );
    assert.deepEqual(
      slides.map((slide) => slide.href),
      ['/WC26', '/SC26', '/AC26'],
    );
    assert.equal(slides[0].line, 'Every piece is hand embroidered.');
    assert.equal(slides[1].tag, 'Up to 50% off');
    assert.equal(slides[1].line, 'Hand-embroidered 2-piece suits from PKR 6,500.');
    assert.equal(slides[2].line, 'Hand-embroidered 3-piece suits.');
    assert.deepEqual(
      slides.map((slide) => [slide.wideSrc, slide.phoneSrc]),
      [
        ['/hero/wide-WC26.jpg', '/hero/phone-WC26.jpg'],
        ['/hero/wide-SC26.jpg', '/hero/phone-SC26.jpg'],
        ['/hero/wide-AC26.jpg', '/hero/phone-AC26.jpg'],
      ],
    );
  });

  test('the sale slide price follows the lowest effective price in the catalog', () => {
    const products = catalog.products.map((product) =>
      product.collectionId === 'SC26' ? { ...product, salePrice: 7200 } : product,
    );
    const slides = buildHeroSlides(catalog.collections, products);
    assert.equal(slides[1].line, 'Hand-embroidered 2-piece suits from PKR 7,200.');
  });

  test('wide and phone metadata URLs override the shipped slide photos', () => {
    const MEDIA = 'https://media.sufiyanathreads.com';
    const collections = catalog.collections.map((collection) =>
      collection.id === 'SC26'
        ? {
            ...collection,
            wideBanner: `${MEDIA}/hero/sale-wide.jpg`,
            phoneBanner: `${MEDIA}/hero/sale-phone.jpg`,
          }
        : collection,
    );
    const slides = buildHeroSlides(collections, catalog.products);

    assert.equal(slides[1].wideSrc, `${MEDIA}/hero/sale-wide.jpg`);
    assert.equal(slides[1].phoneSrc, `${MEDIA}/hero/sale-phone.jpg`);
  });

  test('without any store data the slides still render with shipped photos and no invented price', () => {
    const slides = buildHeroSlides([], []);
    assert.equal(slides.length, 3);
    assert.equal(slides[1].line, 'Hand-embroidered 2-piece suits.');
    assert.equal(slides[0].wideSrc, '/hero/wide-WC26.jpg');
  });
});

describe('shipped hero photos and their pre-built derivatives exist', () => {
  test('every wide and phone crop is present at all five widths in both formats', () => {
    const sources = [...Object.values(COLLECTION_WIDE_PHOTOS), ...Object.values(COLLECTION_PHONE_PHOTOS)];
    for (const src of sources) {
      assert.ok(existsSync(`public${src}`), `missing ${src}`);
      const stem = src.replace(/^\//, '').replace(/\.[^./]+$/, '');
      for (const width of [320, 480, 800, 1200, 1600]) {
        for (const format of ['avif', 'webp']) {
          const derivative = `public/derived/w${width}/${stem}.${format}`;
          assert.ok(existsSync(derivative), `missing ${derivative}`);
        }
      }
    }
  });

  test('the Marcellus woff2 is self-hosted in public/fonts', () => {
    assert.ok(existsSync('public/fonts/marcellus-400-normal.woff2'));
  });
});
