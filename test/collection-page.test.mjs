// Intent: the collection page below the banner (the Quiet index design):
// every piece on one page, kind tabs only where kinds mix, sort only where
// prices differ, reviews own-first then shop newest from one limit=50
// request, and More collections in the shared order with facts from the live catalog.
// Review values below are synthetic placeholders, never live review content.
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
  collectionFilterState,
  collectionKindGroups,
  collectionPricesDiffer,
  collectionReviewSubheading,
  sortCollectionProducts,
} = await import('../lib/collection-page.js');
const {
  COLLECTION_REVIEW_REQUEST_LIMIT,
  buildCollectionReviews,
  buildMoreCollections,
  loadCollectionReviews,
} = await import('../lib/collection-page-data.js');

const catalog = catalogFromStore(fixture);
const membersOf = (id) => catalog.products.filter((product) => product.collectionId === id);

describe('collection page kind tabs appear only where kinds mix', () => {
  test('a mixed-kind collection groups its products in first-seen order with counts and singular or plural labels', () => {
    const groups = collectionKindGroups(membersOf('SC26'));

    assert.deepEqual(groups, [
      { key: '2-PIECE-SUIT', count: 2, label: '2-piece suits' },
      { key: '3-PIECE-SUIT', count: 1, label: '3-piece suit' },
    ]);
    assert.ok(groups.length > 1, 'Sale mixes kinds in the captured catalog');
  });

  test('a single-kind collection has one group, so no kind tabs render', () => {
    const groups = collectionKindGroups(membersOf('MD'));

    assert.equal(groups.length, 1);
    assert.deepEqual(groups[0], { key: '2-PIECE-SUIT', count: 3, label: '2-piece suits' });
  });

  test('a collection with no products has no kind groups', () => {
    assert.deepEqual(collectionKindGroups([]), []);
  });

  test('labels use singular or plural words for each kind present', () => {
    const groups = collectionKindGroups([
      { category: '2-PIECE-SUIT' },
      { category: '3-PIECE-SUIT' },
      { category: '3-PIECE-SUIT' },
      { category: 'KURTI' },
      { category: 'DUPATTA' },
      { category: 'DUPATTA' },
    ]);

    assert.deepEqual(groups, [
      { key: '2-PIECE-SUIT', count: 1, label: '2-piece suit' },
      { key: '3-PIECE-SUIT', count: 2, label: '3-piece suits' },
      { key: 'KURTI', count: 1, label: 'Kurti' },
      { key: 'DUPATTA', count: 2, label: 'Dupattas' },
    ]);
  });
});

describe('collection page kind filter state', () => {
  test('filtering by a present kind keeps only that kind\'s pieces', () => {
    const state = collectionFilterState(membersOf('SC26'), '3-PIECE-SUIT');

    assert.equal(state.showKinds, true);
    assert.equal(state.activeKind, '3-PIECE-SUIT');
    assert.deepEqual(
      state.products.map((product) => product.sku),
      ['ST-SC26-044'],
    );
    assert.equal(state.emptyCollection, false);
  });

  test('a kind selection that matches no piece falls back to All for a non-empty collection', () => {
    const state = collectionFilterState(membersOf('SC26'), 'KURTI');

    assert.equal(state.activeKind, 'all');
    assert.equal(state.showKinds, true);
    assert.deepEqual(
      state.products.map((product) => product.sku),
      ['ST-SC26-051', 'ST-SC26-048', 'ST-SC26-044'],
    );
    assert.equal(state.emptyCollection, false);
  });

  test('a single-kind collection hides tabs and shows all pieces even with a stale selection', () => {
    const state = collectionFilterState(membersOf('MD'), '2-PIECE-SUIT');

    assert.equal(state.showKinds, false);
    assert.equal(state.activeKind, 'all');
    assert.equal(state.products.length, 3);
    assert.equal(state.emptyCollection, false);
  });

  test('only a collection with zero pieces is marked empty', () => {
    const state = collectionFilterState([], '2-PIECE-SUIT');

    assert.deepEqual(state.groups, []);
    assert.equal(state.showKinds, false);
    assert.equal(state.activeKind, 'all');
    assert.deepEqual(state.products, []);
    assert.equal(state.emptyCollection, true);
  });
});

describe('collection page sort appears only where prices differ', () => {
  test('prices differ when effective prices have more than one value', () => {
    assert.equal(collectionPricesDiffer(membersOf('SC26')), true);
  });

  test('one effective price hides the sort control, even across different original prices', () => {
    const salePieces = [
      { price: 13500, salePrice: 6500 },
      { price: 13500, salePrice: 6500 },
      { price: 6500, salePrice: null },
    ];

    assert.equal(collectionPricesDiffer(salePieces), false);
  });

  test('Newest keeps catalog order; price sorts use effective price and keep catalog order for ties', () => {
    const sale = membersOf('SC26');
    assert.deepEqual(
      sale.map((product) => product.sku),
      ['ST-SC26-051', 'ST-SC26-048', 'ST-SC26-044'],
    );

    assert.deepEqual(
      sortCollectionProducts(sale, 'newest').map((product) => product.sku),
      ['ST-SC26-051', 'ST-SC26-048', 'ST-SC26-044'],
    );
    assert.deepEqual(
      sortCollectionProducts(sale, 'low').map((product) => product.sku),
      ['ST-SC26-051', 'ST-SC26-048', 'ST-SC26-044'],
    );
    assert.deepEqual(
      sortCollectionProducts(sale, 'high').map((product) => product.sku),
      ['ST-SC26-044', 'ST-SC26-051', 'ST-SC26-048'],
    );
  });
});

describe('collection page More collections', () => {
  test('lists every other collection in the shared order with art and the home facts line', () => {
    const more = buildMoreCollections({
      collectionId: 'AC26',
      collections: catalog.collections,
      products: catalog.products,
    });

    assert.deepEqual(
      more.map((entry) => entry.id),
      ['SC26', 'MD', 'AT', 'NB'],
    );

    const sale = more[0];
    assert.equal(sale.name, 'Season End Sale');
    assert.equal(sale.href, '/SC26');
    assert.equal(sale.facts, '3 pieces at PKR 6,500, down from PKR 13,500.');
    assert.equal(sale.art.src, '/collection-banner-EOS.webp');
    assert.equal(sale.art.width, 1367);
    assert.equal(sale.art.height, 2048);

    const modest = more[1];
    assert.equal(modest.facts, '3 pieces, from PKR 8,900.');
    assert.equal(modest.art.src, '/collection-banner-MD.webp');
  });

  test('a collection without card art is left out', () => {
    const more = buildMoreCollections({
      collectionId: 'AC26',
      collections: [...catalog.collections, { id: 'ZZ1', name: 'Extra Collection', href: '/ZZ1' }],
      products: catalog.products,
    });

    assert.equal(
      more.some((entry) => entry.id === 'ZZ1'),
      false,
    );
  });
});

describe('collection page Customer reviews', () => {
  const reviews = [
    {
      id: 'r1',
      productSku: 'ST-SC26-051',
      rating: 5,
      comment: 'own quote one',
      author: 'A',
      date: 'Oct 2026',
    },
    {
      id: 'r2',
      productSku: 'ST-AC26-005',
      rating: 5,
      comment: 'other quote',
      author: 'B',
      date: 'Sept 2026',
    },
    {
      id: 'r3',
      productSku: 'ST-SC26-048',
      rating: 4,
      comment: 'own quote two',
      author: 'C',
      date: 'Oct 2026',
    },
    {
      id: 'r4',
      productSku: 'ST-ZZ-999',
      rating: 5,
      comment: 'unpublished piece quote',
      author: 'D',
      date: 'Aug 2026',
    },
  ];

  test("puts this collection's pieces' reviews first by SKU membership, then shop newest, and drops unpublished pieces", () => {
    const ordered = buildCollectionReviews({
      collectionId: 'SC26',
      products: catalog.products,
      reviews,
    });

    assert.deepEqual(
      ordered.map((review) => review.id),
      ['r1', 'r3', 'r2'],
    );
    assert.deepEqual(
      ordered.map((review) => review.fromCollection),
      [true, true, false],
    );

    const [own, , other] = ordered;
    assert.equal(own.piece.name, 'Gulabi');
    assert.equal(own.piece.urdu, 'گلابی');
    assert.equal(own.piece.href, '/SC26/ST-SC26-051');
    assert.equal(own.piece.collectionName, 'Season End Sale');
    assert.ok(own.piece.thumbnail);

    assert.equal(other.piece.name, 'Malai');
    assert.equal(other.piece.collectionName, 'Autumn Collection 2026');
    assert.equal(other.piece.href, '/AC26/ST-AC26-005');
  });

  test('caps the carousel at the requested limit with own reviews led first', () => {
    const ordered = buildCollectionReviews({
      collectionId: 'SC26',
      products: catalog.products,
      reviews,
      limit: 2,
    });

    assert.deepEqual(
      ordered.map((review) => review.id),
      ['r1', 'r3'],
    );
  });

  test('the subline names the own-first fallback, shop-newest fallback, or is empty', () => {
    assert.equal(collectionReviewSubheading({ ownCount: 0, total: 0 }), '');
    assert.equal(collectionReviewSubheading({ ownCount: 0, total: 3 }), 'Newest from across the shop');
    assert.equal(
      collectionReviewSubheading({ ownCount: 1, total: 4 }),
      'This collection first, then the newest from across the shop',
    );
    assert.equal(collectionReviewSubheading({ ownCount: 2, total: 2 }), '');
  });

  test('one review request asks for the newest 50 and returns the joined collection quotes', async () => {
    const calls = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url, options) => {
      calls.push({ url: String(url), options });
      return new Response(
        JSON.stringify({
          reviews: [
            {
              id: 'live-shape-1',
              product_sku: 'ST-SC26-051',
              rating: 5,
              body: 'own quote',
              reviewer_name: 'A',
              reviewed_month: 'Oct 2026',
            },
            {
              id: 'live-shape-2',
              product_sku: 'ST-AC26-005',
              rating: 5,
              body: 'other quote',
              reviewer_name: 'B',
              reviewed_month: 'Sept 2026',
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };

    try {
      const loaded = await loadCollectionReviews({
        collectionId: 'SC26',
        products: catalog.products,
        limit: 8,
      });

      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, `https://store.test/store/reviews?limit=${COLLECTION_REVIEW_REQUEST_LIMIT}`);
      assert.equal(COLLECTION_REVIEW_REQUEST_LIMIT, 50);
      assert.equal(calls[0].options.headers['x-publishable-api-key'], 'pk_test_dummy');
      assert.deepEqual(
        loaded.map((review) => review.id),
        ['live-shape-1', 'live-shape-2'],
      );
      assert.equal(loaded[0].fromCollection, true);
      assert.equal(loaded[1].fromCollection, false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
