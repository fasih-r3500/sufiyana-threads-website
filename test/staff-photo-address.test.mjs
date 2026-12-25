// Intent, from the owner's ask to make staff photos show as fast as the photos shipped here:
// the website serves them from its own address, reads them from media.sufiyanathreads.com
// alone, and is never an open proxy.
//
// The photo names are the shop's own, recorded in test/fixtures/site-images.json. A menu photo's
// follows the same naming rule, `site-<place>-computer-<id>`.
import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

delete process.env.NEXT_PUBLIC_MEDIA_BASE_URL;

const { responsiveSources } = await import('../components/ResponsiveImage/ResponsiveImage.js');
const { siteImagesAt } = await import('../lib/site-images.js');
const { MENU, TYPE_LINKS } = await import('../lib/site.js');
// Next's server sets this global. Without it the helper crashes when Node prints a warning, as
// it does for the .js modules above.
globalThis.AsyncLocalStorage = AsyncLocalStorage;
const { default: testing } = await import('next/experimental/testing/server.js');
const { default: nextConfig } = await import('../next.config.mjs');

const { shoppers } = JSON.parse(
  await readFile(new URL('./fixtures/site-images.json', import.meta.url), 'utf8'),
);
const recorded = siteImagesAt(shoppers, Date.parse(shoppers.now));

const respond = (path) =>
  testing.unstable_getResponseFromNextConfig({
    url: `https://sufiyanathreads.com${path}`,
    nextConfig,
  });

const PAINTED = ['hero-1', 'banner-AC26', 'banner-WC26', 'card-NB', 'about'];
const WIDTHS = [320, 480, 800, 1200, 1600];

test('a page asks the website for every size of a staff photo, read from the media host', async () => {
  for (const place of PAINTED) {
    const { wideSrc, phoneSrc } = recorded[place].photo;
    for (const src of new Set([wideSrc, phoneSrc])) {
      const file = src.split('/').at(-1);
      const sources = responsiveSources(src);

      for (const format of ['avif', 'webp']) {
        assert.equal(
          sources[format],
          WIDTHS.map((w) => `/site-photos/w${w}/${file}.${format} ${w}w`).join(', '),
        );
        for (const width of WIDTHS) {
          const response = await respond(`/site-photos/w${width}/${file}.${format}`);
          assert.equal(
            testing.getRewrittenUrl(response),
            `https://media.sufiyanathreads.com/derived/w${width}/${file}.${format}`,
          );
          // The first photo is as fast as a shipped one only from a copy Vercel keeps.
          assert.equal(response.headers.get('x-vercel-enable-rewrite-caching'), '1');
        }
      }
    }
  }
});

test('a menu photo, named by the shop for its place, is served the same way', async () => {
  for (const { place } of [MENU.newIn, ...TYPE_LINKS, MENU.sale]) {
    const file = `site-${place}-computer-01MAMM5PAYJN6D7BV2P8JJGKNB.jpg`;
    const sources = responsiveSources(`https://media.sufiyanathreads.com/${file}`);

    assert.equal(
      sources.avif,
      WIDTHS.map((w) => `/site-photos/w${w}/${file}.avif ${w}w`).join(', '),
    );
    assert.equal(
      testing.getRewrittenUrl(await respond(`/site-photos/w480/${file}.avif`)),
      `https://media.sufiyanathreads.com/derived/w480/${file}.avif`,
    );
  }
});

test('nothing but a size of a staff photo is passed on', async () => {
  const photo = 'site-banner-WC26-phone-01MAMM5PAYJN6D7BV2P8JJGKNB.jpg';
  assert.ok(testing.getRewrittenUrl(await respond(`/site-photos/w480/${photo}.avif`)));

  for (const path of [
    '/site-photos/w480/NB/ST-NB-001/IMG_5888.JPG.avif',
    '/site-photos/w480/IMG_5888.JPG.avif',
    '/site-photos/w480/collection-banner-WC26.jpg.avif',
    '/site-photos/w480/site-share-computer-01MAMM5T2PRYWMV3BDG87G0CDN.jpg.avif',
    '/site-photos/w480/site-original-menu-sale-01MAMM5T2PRYWMV3BDG87G0CDN.jpg.avif',
    `/site-photos/${photo}`,
    `/site-photos/w480/${photo}`,
    `/site-photos/w640/${photo}.avif`,
    `/site-photos/w4800/${photo}.avif`,
    `/site-photos/w480/${photo}.svg`,
    `/site-photos/w480/${photo}.avif.html`,
    `/site-photos/w480/${photo}.avif/other`,
    `/site-photos/w480/other/${photo}.avif`,
    `/site-photos/w480/..%2F..%2F${photo}.avif`,
    `/site-photos/w480%2F..%2F${photo}.avif`,
    `/site-photos/w480/https://example.com/${photo}.avif`,
    `/site-photos/w480/example.com%2F${photo}.avif`,
    `/site-photos/w480/@example.com/${photo}.avif`,
    `/derived/w480/${photo}.avif`,
  ]) {
    assert.equal(testing.getRewrittenUrl(await respond(path)), null, path);
  }
});
