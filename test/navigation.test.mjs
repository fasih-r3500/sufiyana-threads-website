// Intent: the approved menu plan. Every type of clothes and every collection is in the menu;
// Suits and each type open the Shop page with only those types ticked, newest first; the
// collections come from the shop in the Shop page's order, only with a card picture, and
// without the word Collection. Fixture: the captured Store API catalog in
// data/fixtures/catalog.json, read through the reader the pages use.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, test } from 'node:test';

import { COLLECTION_ORDER } from '../lib/collections.js';
import { menuCollections, menuPhotos } from '../lib/menu-collections.js';
import { buildFilterOptions, parseShopSearch } from '../lib/shop-filters.js';
import { siteImagesAt } from '../lib/site-images.js';
import { MENU, TYPE_LINKS } from '../lib/site.js';
import { catalogFromStore } from '../lib/store.js';

const fixture = JSON.parse(
  await readFile(new URL('../data/fixtures/catalog.json', import.meta.url), 'utf8'),
);
const MEDIA = 'https://media.sufiyanathreads.com';

function storeCollection(id, title, banner) {
  return {
    id: `pcol_${id.toLowerCase()}`,
    title,
    handle: id.toLowerCase(),
    external_id: null,
    metadata: { collection_id: id, ...(banner ? { banner_image: banner } : null) },
  };
}

function catalogWith({ kurti = false, collections = [] } = {}) {
  const payload = structuredClone(fixture);
  payload.collections.push(...collections);
  if (kurti) {
    payload.products.find(
      (product) => product.metadata.source_sku === 'ST-SC26-048',
    ).metadata.source_category = 'KURTI';
  }
  return catalogFromStore(payload);
}

describe('menu links into the Shop page', () => {
  const catalog = catalogWith({ kurti: true });
  const options = buildFilterOptions(catalog.products, catalog.collections);
  const links = [
    [MENU.newIn, []],
    [MENU.suits.all, ['3-piece-suit', '2-piece-suit']],
    [MENU.suits.three, ['3-piece-suit']],
    [MENU.suits.two, ['2-piece-suit']],
    [MENU.hijabs, ['hijab']],
    [MENU.kurtis, ['kurti']],
  ];

  for (const [link, types] of links) {
    test(`${link.label} opens the piece list with ${types.join(' and ') || 'nothing'} ticked, newest first`, () => {
      const url = new URL(link.href, 'https://sufiyanathreads.com');

      assert.equal(url.pathname, '/shop');
      assert.equal(url.hash, '#pieces');
      assert.deepEqual(parseShopSearch(url.search, options), {
        filters: { collection: [], type: types, availability: [], price: [] },
        sort: 'new',
      });
    });
  }
});

describe('menu collections from the shop', () => {
  const { collections } = catalogWith({
    collections: [
      storeCollection('EID27', 'Eid Collection 2027', `${MEDIA}/collection-banner-EID27.jpg`),
      storeCollection('NEW27', 'New Collection', null),
      storeCollection('WC26', 'Winter Collection 2026', `${MEDIA}/collection-banner-WC26.jpg`),
    ],
  });

  test('follow the Shop page order, drop the word Collection and leave out one without a card picture', () => {
    assert.deepEqual(menuCollections(collections, {}), [
      { label: 'Winter 2026', href: '/WC26', photo: `${MEDIA}/collection-banner-WC26.jpg` },
      { label: 'Season End Sale', href: '/SC26', photo: '/collection-banner-EOS.webp' },
      { label: 'Autumn 2026', href: '/AC26', photo: '/collection-banner-AC26.webp' },
      { label: 'Modest', href: '/MD', photo: '/collection-banner-MD.webp' },
      { label: 'Artisan', href: '/AT', photo: '/collection-banner-AT.webp' },
      { label: "Nabeeha's", href: '/NB', photo: '/collection-banner-NB.webp' },
      { label: 'Eid 2027', href: '/EID27', photo: `${MEDIA}/collection-banner-EID27.jpg` },
    ]);
  });

  test('a card photo staff publish lists its collection and shows in the menu', () => {
    const wideSrc = `${MEDIA}/site-card-NEW27-computer-01MAMM5PAYJN6D7BV2P8JJGKNB.jpg`;
    const listed = menuCollections(collections, {
      'card-NEW27': { photo: { wideSrc, phoneSrc: wideSrc, alt: '' } },
    });

    assert.deepEqual(listed.at(-1), { label: 'New', href: '/NEW27', photo: wideSrc });
  });

  test('the built-in list names the same collections in the same order', () => {
    assert.deepEqual(
      MENU.collections.builtIn.map((link) => link.href),
      COLLECTION_ORDER.map((id) => `/${id}`),
    );
  });
});

// Intent: staff change the menu photos on the Site images page, as they change the hero photo.
// Fixture: an answer of `GET /store/site-images` in the shape the shop
// documents, read through the reader the pages use.
describe('menu photos staff publish', () => {
  const span = (wide) => ({ wide_url: wide, phone_url: null, alt_text: '', words: null });
  const answer = {
    places: {
      'menu-hijabs': { live: span(`${MEDIA}/site-menu-hijabs-computer-01MAMM5PAYJN6D7BV2P8JJGKNB.jpg`), next: [] },
      'menu-sale': { live: span(null), next: [] },
      'card-MD': { live: span(`${MEDIA}/site-card-MD-computer-01MAMM5PAYJN6D7BV2P8JJGKNB.jpg`), next: [] },
    },
  };

  test('are listed by place, leaving places without a photo and other pages to their own', () => {
    assert.deepEqual(menuPhotos(siteImagesAt(answer, Date.parse('2026-12-25T12:00:00Z'))), {
      'menu-hijabs': `${MEDIA}/site-menu-hijabs-computer-01MAMM5PAYJN6D7BV2P8JJGKNB.jpg`,
    });
  });

  test('have the six keys the shop admin publishes under', () => {
    assert.deepEqual(
      [MENU.newIn, ...TYPE_LINKS, MENU.sale].map((link) => link.place),
      ['menu-new-in', 'menu-3-piece', 'menu-2-piece', 'menu-hijabs', 'menu-kurtis', 'menu-sale'],
    );
  });
});
