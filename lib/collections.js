/**
 * Collection artwork.
 *
 * A collection may carry its own banner in Medusa metadata (`metadata.banner_image`, written
 * by the importer); when it does, that image represents the collection everywhere.
 * Everything else keeps the artwork shipped with this repository.
 *
 * A banner is declared at its own shape (see lib/banner-dimensions.js), never at one size
 * for every banner: the shipped artwork files happen to share a portrait frame, a banner
 * from the store does not have to.
 */

import { COLLECTION_BLUR } from './blur.js';

/** Every file in `public/collection-banner-*` is this size; a metadata banner is not assumed to be. */
const BANNER_WIDTH = 1367;
const BANNER_HEIGHT = 2048;

/**
 * The box a collection page banner paints into: 100% wide, `max-height: 40rem` on desktop and
 * no cap on a phone (CollectionDetail.module.css), and `.page` is at most 1280px wide with
 * 2rem of padding either side. These are the numbers the `sizes` hint is derived from, so a
 * phone asks for a phone's width and a desktop asks for the width the banner actually draws.
 */
const BANNER_BOX_MAX_HEIGHT_PX = 640;
const PAGE_CONTENT_MAX_WIDTH_PX = 1216;
const PAGE_CONTENT_MOBILE_PADDING = '2.5rem';

/** Home grid: section padding (2rem), gap (1.25rem) and the phone card's side margins (10px). */
const GRID_SECTION_PADDING_PX = 32;
const GRID_GAP_PX = 20;
const CARD_PHONE_MARGIN_PX = 10;

export const COLLECTION_ARTWORK = {
  AC26: {
    alt: 'Autumn Collection 2026',
    src: '/collection-banner-AC26.png',
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
  },
  MD: {
    alt: 'Modest Collection',
    src: '/collection-banner-MD.jpg',
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
  },
  SC26: {
    alt: 'Season End Sale',
    src: '/collection-banner-EOS.jpg',
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
  },
  NB: {
    alt: "Nabeeha's Collection",
    src: '/collection-banner-NB.png',
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
  },
  AT: {
    alt: 'Artisan Collection',
    src: '/collection-banner-AT.png',
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
  },
};

/** Display order of the collections grid on the home and shop pages. */
export const COLLECTION_ORDER = ['AC26', 'MD', 'SC26', 'NB', 'AT'];

export function orderedCollections(collections) {
  const byId = new Map(collections.map((collection) => [collection.id, collection]));
  const ordered = COLLECTION_ORDER.map((id) => byId.get(id)).filter(Boolean);
  const rest = collections.filter((collection) => !COLLECTION_ORDER.includes(collection.id));
  return [...ordered, ...rest];
}

export const SALE_BANNER_TEXT = 'UP TO 50% OFF SALE';

/**
 * The metadata banner as an image with its own intrinsic size, or null.
 *
 * The size comes from collection metadata when the import recorded it, otherwise from one
 * measurement of the image itself (`collection.bannerSize`, attached by the catalog layer).
 * A banner whose shape could not be established is treated as absent: a banner laid out at
 * a guessed shape is worse than the fallback the collection already had.
 */
export function collectionBannerArt(collection) {
  const size = collection?.bannerSize;
  if (!collection?.banner || !size) return null;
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
 * The `sizes` hint for a home-grid card: cards share the row, so the hint is one card's width
 * for the number of cards actually rendered (a 33vw guess is far too wide for five or six).
 */
export function collectionCardSizes(count = 1) {
  const columns = Math.max(1, Math.floor(count) || 1);
  const gaps = (columns - 1) * GRID_GAP_PX;
  const desktop = Math.max(
    1,
    Math.round((PAGE_CONTENT_MAX_WIDTH_PX - gaps) / columns),
  );

  return [
    `(max-width: 640px) calc(100vw - ${CARD_PHONE_MARGIN_PX * 2}px)`,
    `(max-width: 1024px) calc((100vw - ${GRID_SECTION_PADDING_PX * 2 + GRID_GAP_PX}px) / 2)`,
    `(min-width: 1280px) ${desktop}px`,
    `calc((100vw - ${GRID_SECTION_PADDING_PX * 2 + gaps}px) / ${columns})`,
  ].join(', ');
}

/**
 * The image a collection card shows: the banner from collection metadata when it has one and
 * its shape is known, otherwise the artwork committed to this repository, otherwise nothing
 * (the card is omitted, exactly as before). `alt` is always the collection title.
 */
export function collectionCardArt(collection) {
  if (!collection) return null;

  const banner = collectionBannerArt(collection);
  if (banner) return { ...banner, blurDataURL: null };

  const artwork = COLLECTION_ARTWORK[collection.id];
  if (!artwork) return null;

  return { ...artwork, blurDataURL: COLLECTION_BLUR[collection.id] ?? null };
}
