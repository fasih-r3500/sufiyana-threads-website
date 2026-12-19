import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, test } from 'node:test';

const { orderedCollections } = await import('../lib/collections.js');
const { catalogFromStore } = await import('../lib/store.js');

const fixture = JSON.parse(
  await readFile(new URL('../data/fixtures/catalog.json', import.meta.url), 'utf8'),
);

const MEDIA = 'https://media.sufiyanathreads.com';

/** The captured store catalog, optionally including the live store's WC26 collection. */
function storeCollections({ withWc26 = true } = {}) {
  const payload = structuredClone(fixture);
  if (withWc26) {
    payload.collections.push({
      id: 'pcol_wc26',
      title: 'Winter Collection 2026',
      handle: 'wc26',
      external_id: null,
      metadata: {
        collection_id: 'WC26',
        banner_image: `${MEDIA}/collection-banner-WC26.jpg`,
      },
    });
  }
  return catalogFromStore(payload).collections;
}

describe('storefront collection order', () => {
  test('lists WC26, Season End Sale, Autumn 26, MD, Artisan and Nabeeha in that order', () => {
    const ordered = orderedCollections(storeCollections());

    assert.deepEqual(
      ordered.map((collection) => collection.id),
      ['WC26', 'SC26', 'AC26', 'MD', 'AT', 'NB'],
    );
  });

  test('a collection missing from the store is skipped without moving the others', () => {
    const withoutWc26 = orderedCollections(storeCollections({ withWc26: false }));
    assert.deepEqual(
      withoutWc26.map((collection) => collection.id),
      ['SC26', 'AC26', 'MD', 'AT', 'NB'],
    );

    const sparse = orderedCollections(
      storeCollections().filter((collection) => !['WC26', 'MD'].includes(collection.id)),
    );
    assert.deepEqual(
      sparse.map((collection) => collection.id),
      ['SC26', 'AC26', 'AT', 'NB'],
    );
  });

  test('collections outside the configured order keep their store order after the named ones', () => {
    const collections = [
      { id: 'ZZ1', name: 'Extra Collection One' },
      ...storeCollections(),
      { id: 'AA2', name: 'Extra Collection Two' },
    ];

    assert.deepEqual(
      orderedCollections(collections).map((collection) => collection.id),
      ['WC26', 'SC26', 'AC26', 'MD', 'AT', 'NB', 'ZZ1', 'AA2'],
    );
  });
});
