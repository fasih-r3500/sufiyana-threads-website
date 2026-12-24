// Intent, from the owner's ask to hot swap the website's photos and the plan they approved for
// it: the site photo leads, then the collection's metadata photo, then the shipped file, so
// today's photos keep showing if the route fails; scheduled photos are picked by the clock;
// hero words, link and order come from staff while prices stay in Medusa; and a preview stays
// private. A photo saved under the bucket's r2.dev address must show from the media host, and
// a photo on any other host must leave the place as it was.
//
// test/fixtures/site-images.json holds two answers of the shop's own routes, recorded from a
// throwaway shop: what shoppers get, with a photo saved under r2.dev in hero-1, and what a
// preview link of banner-MD gets.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { afterEach, beforeEach, describe, test } from 'node:test';

const nextHeaders =
  'data:text/javascript,' +
  encodeURIComponent(`
    export async function draftMode() { return globalThis.__draft; }
    export async function cookies() { return globalThis.__cookies; }
  `);

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/headers') return { url: nextHeaders, shortCircuit: true };
    if (specifier.startsWith('@/')) {
      return nextResolve(new URL(`../${specifier.slice(2)}.js`, import.meta.url).href, context);
    }
    return nextResolve(specifier, context);
  },
});

process.env.MEDUSA_BACKEND_URL = 'https://shop.test';
process.env.MEDUSA_PUBLISHABLE_KEY = 'pk_test';

const { siteImagesAt } = await import('../lib/site-images.js');
const { buildHeroSlides } = await import('../lib/hero.js');
const { collectionBannerArt, collectionCardArt, withSitePhotos } = await import(
  '../lib/collections.js'
);
const { catalogFromStore } = await import('../lib/store.js');
const { getPreviewState, getSharePicture, getSiteImages } = await import(
  '../lib/site-images-request.js'
);
const route = await import('../app/api/site-images/preview/route.js');

const readJson = async (path) =>
  JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const { shoppers, preview } = await readJson('./fixtures/site-images.json');
const { collections, products } = catalogFromStore(
  await readJson('../data/fixtures/catalog.json'),
);

const MEDIA = 'https://media.sufiyanathreads.com';
const RECORDED_AT = Date.parse(shoppers.now);
const recorded = siteImagesAt(shoppers, RECORDED_AT);

/** The recorded answer with some fields of one place's live version changed. */
function withLive(place, changes) {
  const answer = structuredClone(shoppers);
  Object.assign(answer.places[place].live, changes);
  return siteImagesAt(answer, RECORDED_AT);
}

describe('which photo a place shows', () => {
  test('a photo saved under r2.dev shows from the media host', () => {
    const { wide_url, phone_url } = shoppers.places['hero-1'].live;
    assert.match(wide_url, /^https:\/\/pub-[a-z0-9]+\.r2\.dev\/./);

    assert.equal(recorded['hero-1'].photo.wideSrc, MEDIA + new URL(wide_url).pathname);
    assert.equal(recorded['hero-1'].photo.phoneSrc, MEDIA + new URL(phone_url).pathname);
  });

  test('one address on another host leaves both photos as they were, and the words stay', () => {
    const { phone_url } = shoppers.places['hero-1'].live;
    const elsewhere = `https://photos.example.com${new URL(phone_url).pathname}`;
    const words = { ...shoppers.places['hero-1'].live.words, heading: 'Velvet season' };
    const winter = buildHeroSlides(
      collections,
      products,
      withLive('hero-1', { phone_url: elsewhere, words }),
    ).find((slide) => slide.id === 'WC26');

    assert.equal(winter.heading, 'Velvet season');
    assert.equal(winter.wideSrc, '/hero/wide-WC26.jpg');
    assert.equal(winter.phoneSrc, '/hero/phone-WC26.jpg');
  });

  test('phones show the computer photo when no phone photo was given', () => {
    const { wide_url, phone_url } = shoppers.places['banner-WC26'].live;
    assert.equal(phone_url, null);

    assert.equal(recorded['banner-WC26'].photo.wideSrc, wide_url);
    assert.equal(recorded['banner-WC26'].photo.phoneSrc, wide_url);
  });

  const nabeeha = collections.find((collection) => collection.id === 'NB');
  const inMetadata = {
    ...nabeeha,
    banner: `${MEDIA}/collection-banner-NB.jpg`,
    wideBanner: `${MEDIA}/nb-wide.jpg`,
  };
  const published = { 'banner-NB': recorded['banner-WC26'], 'card-NB': recorded['card-NB'] };
  const { places } = shoppers;
  const surfaces = [
    [
      'the published photos lead',
      withSitePhotos(inMetadata, published),
      [places['banner-WC26'].live.wide_url, places['card-NB'].live.wide_url],
    ],
    [
      'then the photos in collection metadata',
      withSitePhotos(inMetadata, {}),
      [`${MEDIA}/nb-wide.jpg`, `${MEDIA}/collection-banner-NB.jpg`],
    ],
    [
      'then the shipped files',
      withSitePhotos(nabeeha, {}),
      ['/hero/wide-NB.jpg', '/collection-banner-NB.webp'],
    ],
  ];
  for (const [order, collection, expected] of surfaces) {
    test(`on a collection's banner and card ${order}`, () => {
      assert.deepEqual(
        [collectionBannerArt(collection).src, collectionCardArt(collection).src],
        expected,
      );
    });
  }

  test('a card link is still named after its collection', () => {
    const { alt_text } = shoppers.places['card-NB'].live;
    assert.equal(
      collectionCardArt(withSitePhotos(nabeeha, recorded)).alt,
      `Nabeeha's Collection: ${alt_text}`,
    );
  });
});

describe('scheduled photos', () => {
  const { next } = shoppers.places['hero-2'];
  const starts = Date.parse(next[0].from);
  const ends = Date.parse(next[1].from);
  const saleSlideAt = (now) =>
    buildHeroSlides(collections, products, siteImagesAt(shoppers, now)).find(
      (slide) => slide.id === 'SC26',
    );

  test('a version shows from its start until its end and the website\'s own returns', () => {
    const shown = [starts - 1, starts, ends - 1, ends].map((now) => saleSlideAt(now).wideSrc);
    assert.deepEqual(shown, [
      '/hero/wide-SC26.jpg',
      next[0].wide_url,
      next[0].wide_url,
      '/hero/wide-SC26.jpg',
    ]);
  });

  test('a photo published now shows although the shop\'s clock runs ahead of the website\'s', () => {
    const published = Date.parse(shoppers.places['card-NB'].live.from);
    assert.equal(
      siteImagesAt(shoppers, published - 5_000)['card-NB'].photo.wideSrc,
      shoppers.places['card-NB'].live.wide_url,
    );
  });
});

describe('hero words, link, order and price', () => {
  const slides = buildHeroSlides(collections, products, recorded);

  test('slides follow the order staff chose, and one they left alone keeps its own words', () => {
    assert.deepEqual(
      slides.map(({ heading, href, cta }) => [heading, href, cta]),
      [
        ['Eid Collection 2026', '/NB', 'Shop Eid'],
        ['Season End Sale', '/SC26', 'Shop the sale'],
        ['Winter Collection 2026', '/WC26', 'Shop the collection'],
      ],
    );
  });

  test('{lowest price} is the lowest price among the products the button opens', () => {
    assert.equal(slides[0].line, 'Hand-embroidered suits from PKR 6,500.');

    const cheaper = products.map((product) =>
      product.sku === 'ST-NB-002' ? { ...product, price: 4321 } : product,
    );
    const [eid] = buildHeroSlides(collections, cheaper, recorded);
    assert.equal(eid.line, 'Hand-embroidered suits from PKR 4,321.');
  });

  const eidWith = (words) =>
    buildHeroSlides(
      collections,
      products,
      withLive('hero-3', { words: { ...shoppers.places['hero-3'].live.words, ...words } }),
    )[0];

  test('without a price the line shows no half sentence', () => {
    assert.equal(eidWith({ link: '/contact' }).line, 'Hand-embroidered suits.');
    assert.equal(eidWith({ link: '/contact', line: 'Suits at {lowest price}' }).line, '');
  });

  test('the sale tag shows only on a slide that opens the sale', () => {
    assert.deepEqual(
      slides.map((slide) => slide.tag),
      [null, 'Up to 50% off', null],
    );
    assert.equal(eidWith({ link: '/sc26?sort=price' }).tag, 'Up to 50% off');
  });
});

describe('reading the shop', () => {
  const realFetch = globalThis.fetch;
  let asked;
  let answer;

  beforeEach(() => {
    asked = [];
    globalThis.fetch = async (url) => {
      asked.push(url);
      return answer(url);
    };
    globalThis.__draft = {
      isEnabled: false,
      enable() {
        this.isEnabled = true;
      },
      disable() {
        this.isEnabled = false;
      },
    };
    globalThis.__cookies = new (class extends Map {
      get(name) {
        return super.has(name) ? { value: super.get(name) } : undefined;
      }

      set(name, value, options) {
        this.options = options;
        return super.set(name, value);
      }
    })();
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  const heroHeading = (images) => buildHeroSlides(collections, products, images)[0].heading;
  const shopFails = {
    'answers an error': async () => new Response('{}', { status: 500 }),
    'cannot be reached': async () => {
      throw new TypeError('fetch failed');
    },
    'answers something else': async () => Response.json({ places: { 'hero-1': {} } }),
  };

  for (const [how, failing] of Object.entries(shopFails)) {
    test(`when the shop ${how}, today's photos and words show, or the last ones it gave`, async () => {
      const { readSiteImages } = await import(`../lib/site-images.js?${encodeURIComponent(how)}`);

      answer = failing;
      assert.equal(heroHeading(await readSiteImages()), 'Winter Collection 2026');
      answer = async () => Response.json(shoppers);
      assert.equal(heroHeading(await readSiteImages()), 'Eid Collection 2026');
      answer = failing;
      assert.equal(heroHeading(await readSiteImages()), 'Eid Collection 2026');
    });
  }

  const LINK = 'https://sufiyanathreads.com/api/site-images/preview?token=signed.token';
  const shopKnowsTheLink = async (url) =>
    Response.json(url.endsWith('/preview?token=signed.token') ? preview : shoppers);

  test('a good preview link opens its page with the unpublished photo, until the link ends', async () => {
    answer = shopKnowsTheLink;
    const opened = await route.GET(new Request(LINK));

    assert.deepEqual([opened.status, opened.headers.get('location')], [307, '/MD']);
    assert.equal(opened.headers.get('cache-control'), 'no-store');
    assert.equal(globalThis.__cookies.options.httpOnly, true);
    assert.equal(globalThis.__cookies.options.expires.toISOString(), preview.expires_at);

    const staff = await getSiteImages();
    assert.equal(staff.preview, 'showing');
    assert.equal(
      staff.images['banner-MD'].photo.wideSrc,
      preview.places['banner-MD'].live.wide_url,
    );

    answer = async (url) =>
      url.includes('/preview')
        ? Response.json({ code: 'preview_expired' }, { status: 403 })
        : Response.json(shoppers);
    const later = await getSiteImages();
    assert.deepEqual([later.preview, later.images['banner-MD'].photo], ['ended', null]);
  });

  test('leaving a preview ends it', async () => {
    answer = shopKnowsTheLink;
    await route.GET(new Request(LINK));
    const left = await route.POST();

    assert.deepEqual([left.status, left.headers.get('location')], [303, '/']);
    assert.equal(globalThis.__cookies.size, 0);
    assert.deepEqual([await getPreviewState(), (await getSiteImages()).preview], [null, null]);
  });

  const refusals = {
    expired: [403, { code: 'preview_expired' }, 403, /has expired/],
    altered: [403, { code: 'preview_invalid' }, 403, /is not valid/],
    'unanswered by the shop': [502, {}, 503, /did not answer/],
  };
  for (const [kind, [shopStatus, body, status, words]] of Object.entries(refusals)) {
    test(`a preview link that is ${kind} opens nothing and says so`, async () => {
      answer = async () => Response.json(body, { status: shopStatus });
      const refused = await route.GET(new Request(LINK));

      assert.equal(refused.status, status);
      assert.match(await refused.text(), words);
      assert.deepEqual([globalThis.__draft.isEnabled, globalThis.__cookies.size], [false, 0]);
    });
  }

  test('a shopper never waits for the preview route, whatever cookie the browser holds', async () => {
    answer = shopKnowsTheLink;
    globalThis.__cookies.set('st_site_preview', 'signed.token');

    assert.equal(await getPreviewState(), null);
    assert.deepEqual(asked, []);
    assert.equal((await getSiteImages()).images['banner-MD'].photo, null);
    assert.deepEqual(asked, ['https://shop.test/store/site-images']);
  });

  test('a shared link carries the published picture, or the website\'s own without one', async () => {
    const { wide_url, alt_text } = shoppers.places.share.live;
    answer = async () => Response.json(shoppers);
    assert.deepEqual(await getSharePicture(), { url: wide_url, alt: alt_text });

    const unpublished = structuredClone(shoppers);
    unpublished.places.share = { live: shoppers.places['banner-NB'].live, next: [] };
    answer = async () => Response.json(unpublished);
    assert.deepEqual(await getSharePicture(), {
      url: 'https://sufiyanathreads.com/opengraph.jpg',
    });
  });
});
