/**
 * Collection artwork.
 *
 * A collection may carry its own banner in Medusa metadata (`metadata.banner_image`, written
 * by the importer); when it does, that image represents the collection everywhere.
 * Everything else keeps the artwork shipped with this repository.
 *
 * On the collection page a banner is declared at its own shape (see lib/banner-dimensions.js),
 * defaulting to the shared portrait frame. On the home grid every card declares that one
 * portrait frame rather than the banner's own shape: below 641px the card is cropped to it,
 * and from 641px the card fills its cell in the viewport-height grid and crops to cover.
 */

import { DEFAULT_BANNER_SIZE } from './banner-dimensions.js';
import { COLLECTION_BLUR } from './blur.js';

/**
 * The shared 1367 x 2048 portrait frame: the size of every pre-encoded collection banner in
 * `public/`, the frame every home-grid card declares (below 641px the CSS crops each card to
 * it, and above that the card fills its row and crops to cover), and the collection page's
 * declared shape when a banner cannot be measured.
 */
const BANNER_WIDTH = DEFAULT_BANNER_SIZE.width;
const BANNER_HEIGHT = DEFAULT_BANNER_SIZE.height;

/**
 * The box a collection page banner paints into: 100% wide, `max-height: 40rem` on desktop and
 * no cap on a phone (CollectionDetail.module.css), and `.page` is at most 1280px wide with
 * 2rem of padding either side. These are the numbers the `sizes` hint is derived from, so a
 * phone asks for a phone's width and a desktop asks for the width the banner actually draws.
 */
const BANNER_BOX_MAX_HEIGHT_PX = 640;
const PAGE_CONTENT_MAX_WIDTH_PX = 1216;
const PAGE_CONTENT_MOBILE_PADDING = '2.5rem';

/** Home grid: three columns, section padding (2rem), gap (1.25rem) and the phone card's side margins (10px). */
const GRID_COLUMNS = 3;
const GRID_SECTION_PADDING_PX = 32;
const GRID_GAP_PX = 20;
const CARD_PHONE_MARGIN_PX = 10;

export const COLLECTION_ARTWORK = {
  AC26: {
    alt: 'Autumn Collection 2026',
    src: '/collection-banner-AC26.webp',
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
  },
  MD: {
    alt: 'Modest Collection',
    src: '/collection-banner-MD.webp',
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
  },
  SC26: {
    alt: 'Season End Sale',
    src: '/collection-banner-EOS.webp',
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
  },
  NB: {
    alt: "Nabeeha's Collection",
    src: '/collection-banner-NB.webp',
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
  },
  AT: {
    alt: 'Artisan Collection',
    src: '/collection-banner-AT.webp',
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
  },
};

/**
 * Display order of collections on every storefront surface that lists them: the home and
 * shop collection grids, the sitemap and the prerendered collection routes. Collections not
 * named here follow in the order the store returned them.
 */
export const COLLECTION_ORDER = ['WC26', 'SC26', 'AC26', 'MD', 'AT', 'NB'];

export function orderedCollections(collections) {
  const byId = new Map(collections.map((collection) => [collection.id, collection]));
  const ordered = COLLECTION_ORDER.map((id) => byId.get(id)).filter(Boolean);
  const rest = collections.filter((collection) => !COLLECTION_ORDER.includes(collection.id));
  return [...ordered, ...rest];
}

export const SALE_BANNER_TEXT = 'UP TO 50% OFF SALE';

/**
 * The metadata banner as an image with its own intrinsic size, or null when there is no banner.
 *
 * The size is `collection.bannerSize`, attached by `getCollection`: one measurement of the
 * image itself; without one the banner is declared at the default portrait frame.
 */
export function collectionBannerArt(collection) {
  if (!collection?.banner) return null;
  const size = collection.bannerSize ?? DEFAULT_BANNER_SIZE;
  return { src: collection.banner, alt: collection.name, width: size.width, height: size.height };
}

/**
 * The `sizes` hint for a collection page banner: the width the banner is actually painted at.
 *
 * A banner taller than the 40rem box is contained inside it, so it draws at `height × aspect`
 * rather than at the full content width; asking for the full width would download a source
 * the page never displays.
 */
export function collectionBannerSizes(size) {
  const aspect = size?.height ? size.width / size.height : null;
  const paintedWidth = aspect
    ? Math.min(PAGE_CONTENT_MAX_WIDTH_PX, Math.max(1, Math.round(BANNER_BOX_MAX_HEIGHT_PX * aspect)))
    : PAGE_CONTENT_MAX_WIDTH_PX;

  return `(max-width: 768px) calc(100vw - ${PAGE_CONTENT_MOBILE_PADDING}), ${paintedWidth}px`;
}

/**
 * The `sizes` hint for a home-grid card: the grid lays out three cards per row, so the hint is
 * one card's width in that three-column row. Below 640px the grid stacks, one full-width card
 * per row, so the hint is the viewport width minus the card's side margins.
 */
export function collectionCardSizes() {
  const gaps = (GRID_COLUMNS - 1) * GRID_GAP_PX;
  const desktop = Math.max(
    1,
    Math.round((PAGE_CONTENT_MAX_WIDTH_PX - gaps) / GRID_COLUMNS),
  );

  return [
    `(max-width: 640px) calc(100vw - ${CARD_PHONE_MARGIN_PX * 2}px)`,
    `(min-width: 1280px) ${desktop}px`,
    `calc((100vw - ${GRID_SECTION_PADDING_PX * 2 + gaps}px) / ${GRID_COLUMNS})`,
  ].join(', ');
}

/**
 * The image a collection card shows: the banner from collection metadata when it has one,
 * otherwise the artwork committed to this repository, otherwise nothing (the card is omitted,
 * exactly as before). `alt` is always the collection title.
 *
 * A banner card declares the shared 1367 x 2048 portrait frame, not the banner's own shape:
 * the grid shapes every card itself, so the shape would change nothing, and the grid must not
 * make a network request per card to learn it.
 */
export function collectionCardArt(collection) {
  if (!collection) return null;

  if (collection.banner) {
    return {
      src: collection.banner,
      alt: collection.name,
      width: BANNER_WIDTH,
      height: BANNER_HEIGHT,
      blurDataURL: null,
    };
  }

  const artwork = COLLECTION_ARTWORK[collection.id];
  if (!artwork) return null;

  return { ...artwork, blurDataURL: COLLECTION_BLUR[collection.id] ?? null };
}
