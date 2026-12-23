import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NEXT_PUBLIC_MEDIA_BASE_URL = 'https://media.sufiyanathreads.com';

const { rewriteMediaHost } = await import('../lib/media.js');

test('a bare r2.dev bucket URL is served through the media domain', () => {
  assert.equal(
    rewriteMediaHost(
      'https://pub-example123.r2.dev/SC26/ST-SC26-051/front.jpg',
    ),
    'https://media.sufiyanathreads.com/SC26/ST-SC26-051/front.jpg',
  );
});

test('query strings and paths are preserved', () => {
  assert.equal(
    rewriteMediaHost('https://pub-abc123.r2.dev/a/b.png?width=640&v=2'),
    'https://media.sufiyanathreads.com/a/b.png?width=640&v=2',
  );
});

test('a URL already on the media domain is untouched', () => {
  const url = 'https://media.sufiyanathreads.com/AC26/ST-AC26-001/1.png';
  assert.equal(rewriteMediaHost(url), url);
});

test('other hosts and relative paths are untouched', () => {
  assert.equal(
    rewriteMediaHost('https://example.com/photo.jpg'),
    'https://example.com/photo.jpg',
  );
  assert.equal(rewriteMediaHost('/sample/sc26-051-1.jpg'), '/sample/sc26-051-1.jpg');
  assert.equal(rewriteMediaHost(null), null);
  assert.equal(rewriteMediaHost(''), '');
});

const { DERIVATIVE_WIDTHS, derivedLocalUrl, derivedMediaUrl } = await import('../lib/media.js');

const MEDIA = 'https://media.sufiyanathreads.com';

test('the five derivative widths are listed once, smallest first', () => {
  assert.deepEqual(DERIVATIVE_WIDTHS, [320, 480, 800, 1200, 1600]);
});

test('a media URL maps to its pre-built AVIF and WebP derivative, preserving case', () => {
  const original = `${MEDIA}/NB/ST-NB-001/IMG_5888.JPG`;
  assert.equal(
    derivedMediaUrl(original, 480, 'avif'),
    `${MEDIA}/derived/w480/NB/ST-NB-001/IMG_5888.JPG.avif`,
  );
  assert.equal(
    derivedMediaUrl(original, 1600, 'webp'),
    `${MEDIA}/derived/w1600/NB/ST-NB-001/IMG_5888.JPG.webp`,
  );
});

test('a bare r2.dev bucket URL maps through the media host', () => {
  assert.equal(
    derivedMediaUrl('https://pub-example123.r2.dev/AC26/ST-AC26-001/My Look.PNG', 800, 'avif'),
    `${MEDIA}/derived/w800/AC26/ST-AC26-001/My%20Look.PNG.avif`,
  );
});

test('spaces in media paths are encoded once and mixed case is kept', () => {
  assert.equal(
    derivedMediaUrl(`${MEDIA}/Winter Collection/Mix Case.JPG`, 320, 'webp'),
    `${MEDIA}/derived/w320/Winter%20Collection/Mix%20Case.JPG.webp`,
  );
  assert.equal(
    derivedMediaUrl(`${MEDIA}/Winter%20Collection/Mix%20Case.JPG`, 320, 'webp'),
    `${MEDIA}/derived/w320/Winter%20Collection/Mix%20Case.JPG.webp`,
  );
});

test('a query string does not leak into the derivative key', () => {
  assert.equal(
    derivedMediaUrl(`${MEDIA}/NB/ST-NB-001/IMG_5888.JPG?v=2`, 480, 'webp'),
    `${MEDIA}/derived/w480/NB/ST-NB-001/IMG_5888.JPG.webp`,
  );
});

test('local paths, other hosts, bad widths and unknown formats are not mapped', () => {
  assert.equal(derivedMediaUrl('/sample/sc26-051-1.jpg', 480, 'webp'), null);
  assert.equal(derivedMediaUrl('https://cdn.example.com/NB/a.jpg', 480, 'webp'), null);
  assert.equal(derivedMediaUrl(`${MEDIA}/NB/a.jpg`, 0, 'webp'), null);
  assert.equal(derivedMediaUrl(`${MEDIA}/NB/a.jpg`, 480, 'jpg'), null);
  assert.equal(derivedMediaUrl(null, 480, 'webp'), null);
  assert.equal(derivedMediaUrl(`${MEDIA}/derived/w480/NB/a.jpg.avif`, 480, 'avif'), null);
});

test('local pre-encoded artwork maps under public/derived at each width', () => {
  assert.equal(
    derivedLocalUrl('/collection-banner-AC26.webp', 320, 'avif'),
    '/derived/w320/collection-banner-AC26.avif',
  );
  assert.equal(
    derivedLocalUrl('/videos/sufiyana-origins-poster.jpg', 800, 'webp'),
    '/derived/w800/videos/sufiyana-origins-poster.webp',
  );
  assert.equal(
    derivedLocalUrl('/videos/My Poster.webp', 480, 'avif'),
    '/derived/w480/videos/My%20Poster.avif',
  );
  assert.equal(derivedLocalUrl(`${MEDIA}/NB/a.jpg`, 480, 'webp'), null);
  assert.equal(derivedLocalUrl('collection-banner-AC26.webp', 480, 'webp'), null);
});
