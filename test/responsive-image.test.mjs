import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

process.env.NEXT_PUBLIC_MEDIA_BASE_URL = 'https://media.sufiyanathreads.com';

const { default: ResponsiveImage, responsiveSources } = await import(
  '../components/ResponsiveImage/ResponsiveImage.js'
);

const MEDIA = 'https://media.sufiyanathreads.com';
const SOURCE = `${MEDIA}/NB/ST-NB-001/IMG_5888.JPG`;
const SIZES = '(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 25vw';

function render(props) {
  return renderToStaticMarkup(createElement(ResponsiveImage, props));
}

describe('ResponsiveImage picture markup', () => {
  test('renders an AVIF source and a WebP img srcset at all five widths', () => {
    const html = render({
      src: SOURCE,
      alt: 'Noor suit',
      sizes: SIZES,
      width: 400,
      height: 500,
      className: 'photo',
    });

    assert.match(html, /^<picture[^>]*>/);
    assert.match(html, /<source[^>]*type="image\/avif"/);
    assert.ok(
      html.includes(
        `srcSet="${[320, 480, 800, 1200, 1600]
          .map((w) => `${MEDIA}/derived/w${w}/NB/ST-NB-001/IMG_5888.JPG.avif ${w}w`)
          .join(', ')}"`,
      ),
    );
    assert.ok(
      html.includes(
        `srcSet="${[320, 480, 800, 1200, 1600]
          .map((w) => `${MEDIA}/derived/w${w}/NB/ST-NB-001/IMG_5888.JPG.webp ${w}w`)
          .join(', ')}"`,
      ),
    );
    assert.ok(html.includes(`sizes="${SIZES}"`));
    assert.ok(html.includes(`src="${SOURCE}"`));
    assert.ok(html.includes('width="400"'));
    assert.ok(html.includes('height="500"'));
    assert.ok(html.includes('loading="lazy"'));
    assert.ok(html.includes('alt="Noor suit"'));
    assert.ok(html.includes('class="photo"'));
    assert.equal(html.includes('rel="preload"'), false);
  });

  test('preload renders one AVIF preload link and the img is eager with high priority', () => {
    const html = render({
      src: SOURCE,
      alt: '',
      sizes: '100vw',
      fill: true,
      preload: true,
      fetchPriority: 'high',
    });

    const links = html.match(/<link /g) ?? [];
    assert.equal(links.length, 1);
    assert.match(html, /<link[^>]*rel="preload"/);
    assert.match(html, /<link[^>]*as="image"/);
    assert.match(html, /<link[^>]*type="image\/avif"/);
    assert.match(html, /<link[^>]*fetchPriority="high"/);
    assert.ok(html.includes('imageSrcSet="'));
    assert.ok(html.includes('.avif 320w'));
    assert.equal(html.includes('href="'), false);
    assert.ok(html.includes('loading="eager"'));
    assert.ok(html.includes('fetchPriority="high"'));
    assert.ok(!/width="\d+"/.test(html));
    assert.ok(html.includes('position:absolute'));
    assert.ok(html.includes('height:100%'));
    assert.ok(html.includes('width:100%'));
  });

  test('loading and fetchPriority pass through for eager non-preloaded images', () => {
    const html = render({
      src: SOURCE,
      alt: 'Suit',
      sizes: SIZES,
      fill: true,
      loading: 'eager',
      fetchPriority: 'auto',
    });
    assert.ok(html.includes('loading="eager"'));
    assert.ok(html.includes('fetchPriority="auto"'));
    assert.equal(html.includes('rel="preload"'), false);
  });

  test('local pre-encoded artwork uses public/derived srcsets and its WebP source', () => {
    const html = render({
      src: '/collection-banner-AC26.webp',
      alt: 'Autumn Collection 2026',
      sizes: '300px',
      width: 1367,
      height: 2048,
      localDerivatives: true,
    });

    assert.ok(html.includes('/derived/w320/collection-banner-AC26.avif 320w'));
    assert.ok(html.includes('/derived/w1600/collection-banner-AC26.webp 1600w'));
    assert.ok(html.includes('src="/collection-banner-AC26.webp"'));
    assert.ok(html.includes('width="1367"'));
    assert.ok(html.includes('height="2048"'));
  });

  test('an unmapped local source renders one img with no derivative sources or preload', () => {
    const html = render({
      src: '/logo-transparent.png',
      alt: 'Sufiyana Threads',
      width: 180,
      height: 51,
      className: 'logo',
    });

    assert.match(html, /^<picture[^>]*><img /);
    assert.equal(html.includes('<source'), false);
    assert.equal(html.includes('rel="preload"'), false);
    assert.equal(/srcset/i.test(html), false);
    assert.ok(html.includes('src="/logo-transparent.png"'));
    assert.ok(html.includes('width="180"'));
    assert.ok(html.includes('height="51"'));
  });

  test('an unresponsive eager image preloads its original source once when asked', () => {
    const html = render({
      src: '/sample/sc26-051-1.jpg',
      alt: 'Suit',
      fill: true,
      sizes: '50vw',
      loading: 'eager',
      fetchPriority: 'high',
      preload: true,
    });

    assert.equal((html.match(/<link /g) ?? []).length, 1);
    assert.ok(html.includes('rel="preload"'));
    assert.ok(html.includes('as="image"'));
    assert.ok(html.includes('href="/sample/sc26-051-1.jpg"'));
    assert.ok(html.includes('fetchPriority="high"'));
    assert.equal(html.includes('<source'), false);
  });

  test('responsiveSources reports no sets for an unmapped sample image and both sets for media', () => {
    assert.deepEqual(responsiveSources('/sample/sc26-051-1.jpg'), { avif: null, webp: null });
    const sources = responsiveSources(SOURCE);
    assert.ok(sources.avif.includes('.avif 320w'));
    assert.ok(sources.webp.includes('.webp 1600w'));
  });

  test('art-directed sources render matching media sources and preload links', () => {
    const html = render({
      src: '/hero/wide-WC26.jpg',
      alt: '',
      sizes: '100vw',
      fill: true,
      localDerivatives: true,
      preload: true,
      fetchPriority: 'high',
      artSources: [{ src: '/hero/phone-WC26.jpg', media: '(max-width: 640px)' }],
      defaultMedia: '(min-width: 641px)',
    });

    assert.equal((html.match(/<link /g) ?? []).length, 2);
    assert.match(html, /<link[^>]*media="\(max-width: 640px\)"[^>]*type="image\/avif"/);
    assert.match(html, /<link[^>]*media="\(max-width: 640px\)"[^>]*imageSrcSet="[^"]*\/derived\/w320\/hero\/phone-WC26\.avif 320w/);
    assert.match(html, /<link[^>]*media="\(min-width: 641px\)"[^>]*imageSrcSet="[^"]*\/derived\/w320\/hero\/wide-WC26\.avif 320w/);
    assert.match(html, /<source[^>]*media="\(max-width: 640px\)"[^>]*type="image\/avif"/);
    assert.match(html, /<source[^>]*media="\(max-width: 640px\)"[^>]*type="image\/webp"/);
    assert.ok(html.includes('/derived/w1600/hero/phone-WC26.webp 1600w'));
    assert.ok(html.includes('/derived/w1600/hero/wide-WC26.avif 1600w'));
    assert.ok(html.includes('src="/hero/wide-WC26.jpg"'));
  });
});
