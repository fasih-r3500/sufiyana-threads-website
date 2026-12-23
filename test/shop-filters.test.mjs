// Intent: the approved ST-61 Shop page filters, counts, sorting, URL state and
// batch size (captain: collections first, four filters, Type hides empty kinds,
// availability and sale-price bands as the card decides, filters in the address,
// Show more adds 24). Fixture: the captured Store API catalog in
// data/fixtures/catalog.json, read through the same catalog reader the pages use.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, test } from 'node:test';

import { catalogFromStore } from '../lib/store.js';
import { orderedCollections } from '../lib/collections.js';
import {
  SHOP_BATCH_SIZE,
  buildFilterOptions,
  buildShopUrl,
  countLabel,
  emptyFilters,
  filterCounts,
  filterProducts,
  hasActiveFilters,
  parseShopSearch,
  priceBand,
  productAvailability,
  selectedChips,
  selectedCount,
  sortProducts,
  toggleFilter,
} from '../lib/shop-filters.js';

const fixture = JSON.parse(
  await readFile(new URL('../data/fixtures/catalog.json', import.meta.url), 'utf8'),
);
const catalog = catalogFromStore(fixture);
const collections = orderedCollections(catalog.collections);
const options = buildFilterOptions(catalog.products, collections);

const skus = (products) => products.map((product) => product.sku);
const optionIds = (groupId) =>
  options.find((group) => group.id === groupId).options.map((option) => option.id);

describe('shop filter options from the catalog', () => {
  test('groups read Collection, Type, Availability, Price; Type omits kinds with no pieces', () => {
    assert.deepEqual(
      options.map((group) => group.label),
      ['Collection', 'Type', 'Availability', 'Price'],
    );
    // The fixture has suits and the Modest hijabs, so no Dupattas or Kurtis row appears.
    assert.deepEqual(optionIds('type'), ['3-piece-suit', '2-piece-suit', 'hijab']);
    assert.deepEqual(
      options.find((group) => group.id === 'type').options.map((option) => option.label),
      ['3-piece suits', '2-piece suits', 'Hijabs'],
    );
    assert.deepEqual(optionIds('availability'), ['ready', 'made-to-order']);
    assert.deepEqual(optionIds('price'), ['under-10000', '10000-20000', 'over-20000']);
  });

  test('Collection follows COLLECTION_ORDER and shows the storefront display name', () => {
    assert.deepEqual(optionIds('collection'), ['SC26', 'AC26', 'MD', 'AT', 'NB']);
    const sc26 = options
      .find((group) => group.id === 'collection')
      .options.find((option) => option.id === 'SC26');
    assert.equal(sc26.label, 'Season End Sale');
  });

  test('option counts apply the other groups but not their own', () => {
    const all = filterCounts(catalog.products, emptyFilters(), options);
    assert.deepEqual(all.collection, { SC26: 3, MD: 3, AC26: 2, NB: 2, AT: 2 });
    assert.deepEqual(all.type, { '2-piece-suit': 4, '3-piece-suit': 5, hijab: 3 });
    assert.deepEqual(all.availability, { ready: 11, 'made-to-order': 1 });
    assert.deepEqual(all.price, { 'under-10000': 7, '10000-20000': 3, 'over-20000': 2 });

    const sc26Only = filterCounts(
      catalog.products,
      { ...emptyFilters(), collection: ['SC26'] },
      options,
    );
    assert.equal(sc26Only.type['2-piece-suit'], 2);
    assert.equal(sc26Only.type['3-piece-suit'], 1);
    assert.equal(sc26Only.price['under-10000'], 2);
    assert.equal(sc26Only.price['10000-20000'], 1);
    assert.equal(sc26Only.availability.ready, 3);
    assert.equal(sc26Only.availability['made-to-order'], 0);
    assert.deepEqual(sc26Only.collection, { SC26: 3, MD: 3, AC26: 2, NB: 2, AT: 2 });

    const threePiece = filterCounts(
      catalog.products,
      {
        ...emptyFilters(),
        type: ['3-piece-suit'],
      },
      options,
    );
    assert.deepEqual(threePiece.collection, { SC26: 1, AC26: 2, NB: 1, AT: 1, MD: 0 });
    assert.equal(threePiece.availability['made-to-order'], 0);
  });
});

describe('availability and price bands follow ProductCard', () => {
  const bySku = (sku) => catalog.products.find((product) => product.sku === sku);
  const priced = (sku, price, salePrice = null) => ({
    ...bySku(sku),
    price,
    salePrice,
  });

  test('made to order is backorder with no stock; otherwise ready to ship', () => {
    assert.equal(productAvailability(bySku('ST-MD-017')), 'made-to-order');
    assert.equal(productAvailability(bySku('ST-MD-016')), 'ready');
    assert.equal(productAvailability(bySku('ST-SC26-044')), 'ready');
  });

  test('price bands use the sale price when there is one', () => {
    assert.equal(priceBand(bySku('ST-SC26-051')), 'under-10000');
    assert.equal(priceBand(bySku('ST-SC26-044')), '10000-20000');
    assert.equal(priceBand(bySku('ST-AT-013')), 'over-20000');
    assert.equal(priceBand(priced('ST-NB-001', 9500, 4000)), 'under-10000');
    assert.equal(priceBand(priced('ST-NB-001', 12000)), '10000-20000');
    assert.equal(priceBand(priced('ST-NB-001', 10000)), '10000-20000');
    assert.equal(priceBand(priced('ST-NB-001', 20000)), 'over-20000');
  });
});

describe('ticks widen within a group and narrow across groups', () => {
  test('more Type ticks widen, while a Collection tick narrows them', () => {
    const oneType = filterProducts(catalog.products, {
      ...emptyFilters(),
      type: ['3-piece-suit'],
    });
    const allTypes = filterProducts(catalog.products, {
      ...emptyFilters(),
      type: ['3-piece-suit', '2-piece-suit', 'hijab'],
    });
    assert.equal(oneType.length, 5);
    assert.equal(allTypes.length, catalog.products.length);

    const hijabs = filterProducts(catalog.products, {
      ...emptyFilters(),
      type: ['hijab'],
    });
    assert.deepEqual(skus(hijabs), ['ST-MD-017', 'ST-MD-016', 'ST-MD-015']);

    const sc26AndBothTypes = filterProducts(catalog.products, {
      ...emptyFilters(),
      collection: ['SC26'],
      type: ['3-piece-suit', '2-piece-suit'],
    });
    assert.deepEqual(skus(sc26AndBothTypes), [
      'ST-SC26-051',
      'ST-SC26-048',
      'ST-SC26-044',
    ]);

    const sc26ThreePiece = filterProducts(catalog.products, {
      ...emptyFilters(),
      collection: ['SC26'],
      type: ['3-piece-suit'],
    });
    assert.deepEqual(skus(sc26ThreePiece), ['ST-SC26-044']);
  });

  test('Availability narrows to the one made-to-order piece with no stock', () => {
    const made = filterProducts(catalog.products, {
      ...emptyFilters(),
      availability: ['made-to-order'],
    });
    assert.deepEqual(skus(made), ['ST-MD-017']);
  });
});

describe('filters and sort in the address', () => {
  test('parse and build roundtrip the approved URL shape', () => {
    const search =
      '?collection=SC26&type=3-piece-suit,2-piece-suit&availability=ready&sort=price-low';
    const state = parseShopSearch(search, options);

    assert.deepEqual(state.filters, {
      collection: ['SC26'],
      type: ['3-piece-suit', '2-piece-suit'],
      availability: ['ready'],
      price: [],
    });
    assert.equal(state.sort, 'price-low');
    assert.equal(buildShopUrl(state), `/shop${search}`);

    const duplicate = parseShopSearch('?type=2-piece-suit,2-piece-suit,3-piece-suit', options);
    assert.deepEqual(duplicate.filters.type, ['3-piece-suit', '2-piece-suit']);
    assert.equal(buildShopUrl(duplicate), '/shop?type=3-piece-suit,2-piece-suit');
  });

  test('unknown values are ignored and an unknown sort falls back to Newest', () => {
    const state = parseShopSearch(
      '?collection=sc26&collection=nope&type=wizard&price=over-20000&sort=random',
      options,
    );
    assert.deepEqual(state.filters.collection, ['SC26']);
    assert.deepEqual(state.filters.type, []);
    assert.deepEqual(state.filters.price, ['over-20000']);
    assert.equal(state.sort, 'new');
    assert.equal(buildShopUrl(state), '/shop?collection=SC26&price=over-20000');
  });

  test('toggle keeps option order, chips use short labels and Clear all empties filters', () => {
    let filters = emptyFilters();
    assert.equal(hasActiveFilters(filters), false);
    assert.equal(selectedCount(filters), 0);

    filters = toggleFilter(filters, options, 'type', '2-piece-suit');
    filters = toggleFilter(filters, options, 'type', '3-piece-suit');
    filters = toggleFilter(filters, options, 'availability', 'made-to-order');
    filters = toggleFilter(filters, options, 'collection', 'SC26');

    assert.deepEqual(filters.type, ['3-piece-suit', '2-piece-suit']);
    assert.equal(selectedCount(filters), 4);
    assert.equal(hasActiveFilters(filters), true);
    assert.deepEqual(selectedChips(options, filters), [
      { group: 'collection', id: 'SC26', label: 'Season End Sale' },
      { group: 'type', id: '3-piece-suit', label: '3-piece suits' },
      { group: 'type', id: '2-piece-suit', label: '2-piece suits' },
      { group: 'availability', id: 'made-to-order', label: 'Made to order' },
    ]);

    filters = toggleFilter(filters, options, 'availability', 'made-to-order');
    assert.deepEqual(filters.availability, []);
    assert.equal(selectedCount(filters), 3);
  });

  test('the heading count reads "N pieces" until a filter is ticked, then "N of M pieces"', () => {
    assert.equal(countLabel(12, 12, false), '12 pieces');
    assert.equal(countLabel(3, 12, true), '3 of 12 pieces');
  });
});

describe('sorting and Show more batch size', () => {
  test('Newest keeps catalog order; price sorts use the effective sale price', () => {
    assert.deepEqual(skus(sortProducts(catalog.products, 'new')), skus(catalog.products));

    assert.deepEqual(skus(sortProducts(catalog.products, 'price-low')), [
      'ST-SC26-051',
      'ST-SC26-048',
      'ST-NB-001',
      'ST-NB-002',
      'ST-MD-016',
      'ST-MD-017',
      'ST-MD-015',
      'ST-SC26-044',
      'ST-AC26-005',
      'ST-AC26-001',
      'ST-AT-013',
      'ST-AT-012',
    ]);

    assert.deepEqual(
      skus(sortProducts(catalog.products, 'price-high')).slice(0, 2),
      ['ST-AT-012', 'ST-AT-013'],
    );
    assert.equal(skus(sortProducts(catalog.products, 'price-high')).at(-1), 'ST-SC26-051');
  });

  test('Show more adds 24 pieces at a time', () => {
    assert.equal(SHOP_BATCH_SIZE, 24);
  });
});
