/**
 * Collection artwork.
 *
 * A photo staff publish on the shop admin's Site images page leads on the surface it was
 * published for: `siteBanner` on the collection page banner and `siteCard` on every card.
 * Without one, each surface reads as follows.
 *
 * A collection may carry its own banner in Medusa metadata (`metadata.banner_image`, written
 * by the importer); the shop collection grid and the home More collections row show that
 * image on the collection's card, and an unknown collection still falls back to it. Everything
 * else keeps the artwork shipped with this repository.
 *
 * On the collection page the one-photo banner, and on the home hero the slide photos, use
 * the wide and phone keys in collection metadata (`banner_wide_image`, `banner_phone_image`)
 * when present, then the crop artwork shipped under `public/hero/`, then today's
 * `banner_image` for an unknown collection. Collection cards keep reading `banner_image` and
 * framing every card to the shared portrait shape.
 */

import { DEFAULT_BANNER_SIZE } from './banner-dimensions.js';
import { COLLECTION_BLUR } from './blur.js';

/**
 * The shared 1367 x 2048 portrait frame: the size of every pre-encoded collection artwork in
 * `public/`, and the frame every collection card declares (the CSS crops each card to it).
 */
const BANNER_WIDTH = DEFAULT_BANNER_SIZE.width;
const BANNER_HEIGHT = DEFAULT_BANNER_SIZE.height;

/**
 * Constants kept for the legacy contained-poster hint in `collectionBannerSizes` below, which
 * has no runtime caller since the one-photo collection banner spans full width. That old poster
 * painted 100% wide with a 40rem (640px) max-height inside a 1216px content width, and its
 * phone hint subtracted 2.5rem of side inset. `PAGE_CONTENT_MAX_WIDTH_PX` also sizes desktop
 * cards in the shop collection row.
 */
const BANNER_BOX_MAX_HEIGHT_PX = 640;
const PAGE_CONTENT_MAX_WIDTH_PX = 1216;
const PAGE_CONTENT_MOBILE_PADDING = '2.5rem';

/** Shop collection row: six columns, section padding (2rem), gap (1rem) and a 128px phone rail card. */
const GRID_COLUMNS = 6;
const GRID_SECTION_PADDING_PX = 32;
const GRID_GAP_PX = 16;
const CARD_PHONE_WIDTH_PX = 128;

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
 * Display order of collections on every storefront surface that lists them: the home
 * Collections section, the shop collection grid, the sitemap and the prerendered collection
 * routes. Collections not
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

/** The sale phrase shown in the red tag on the hero and collection banners. */
export const SALE_TAG_TEXT = 'Up to 50% off';

/**
 * Shipped crop photos for the one-photo collection banners and the three home hero slides.
 * These are the defaults; a URL in the collection's own metadata keys wins when present.
 */
export const COLLECTION_WIDE_PHOTOS = {
  WC26: '/hero/wide-WC26.jpg',
  SC26: '/hero/wide-SC26.jpg',
  AC26: '/hero/wide-AC26.jpg',
  MD: '/hero/wide-MD.jpg',
  AT: '/hero/wide-AT.jpg',
  NB: '/hero/wide-NB.jpg',
};

export const COLLECTION_PHONE_PHOTOS = {
  WC26: '/hero/phone-WC26.jpg',
  SC26: '/hero/phone-SC26.jpg',
  AC26: '/hero/phone-AC26.jpg',
};

/** A collection with the banner and card photos staff published for it, null where none are. */
export function withSitePhotos(collection, siteImages) {
  return {
    ...collection,
    siteBanner: siteImages[`banner-${collection.id}`]?.photo ?? null,
    siteCard: siteImages[`card-${collection.id}`]?.photo ?? null,
  };
}

/**
 * The wide photo source for a collection: the new metadata key when present, otherwise the
 * crop shipped for the six collections, otherwise the legacy `banner_image` so a collection
 * unknown to the shipped artwork still gets a photo.
 */
export function collectionWidePhoto(collection, id = collection?.id) {
  const key = String(id ?? collection?.id ?? '').toUpperCase();
  return collection?.wideBanner || COLLECTION_WIDE_PHOTOS[key] || collection?.banner || null;
}

/**
 * The phone photo for a hero slide: the new phone metadata key when present, otherwise the
 * shipped phone crop, otherwise the wide photo.
 */
export function collectionPhonePhoto(collection, id = collection?.id) {
  const key = String(id ?? collection?.id ?? '').toUpperCase();
  return (
    collection?.phoneBanner ||
    COLLECTION_PHONE_PHOTOS[key] ||
    collectionWidePhoto(collection, id)
  );
}

/**
 * The one-photo collection banner source, or null when no photo is available. The photo is
 * painted as a fixed-height cover crop with the collection name over it, so no intrinsic
 * size is declared and the overlaid name is the heading. Only a staff photo has a phone crop
 * and a description of its own.
 */
export function collectionBannerArt(collection) {
  if (!collection) return null;
  if (collection.siteBanner) {
    const { wideSrc, phoneSrc, alt } = collection.siteBanner;
    return { src: wideSrc, phoneSrc, alt };
  }
  const src = collectionWidePhoto(collection);
  if (!src) return null;
  return { src, alt: '' };
}

/**
 * The `sizes` hint for the legacy contained collection poster: the width the banner is
 * actually painted at. The one-photo collection banner now spans the full width, so
 * CollectionBrowser uses its own full-width hint and this helper has no runtime caller.
 */
export function collectionBannerSizes(size) {
  const aspect = size?.height ? size.width / size.height : null;
  const paintedWidth = aspect
    ? Math.min(PAGE_CONTENT_MAX_WIDTH_PX, Math.max(1, Math.round(BANNER_BOX_MAX_HEIGHT_PX * aspect)))
    : PAGE_CONTENT_MAX_WIDTH_PX;

  return `(max-width: 768px) calc(100vw - ${PAGE_CONTENT_MOBILE_PADDING}), ${paintedWidth}px`;
}

/**
 * The `sizes` hint for a card in the shop collection row: six cards sit in one row on desktop,
 * so the hint is one card's width in that six-column row. Below 768px the row is a sideways
 * rail of 128px cards.
 */
export function collectionCardSizes() {
  const gaps = (GRID_COLUMNS - 1) * GRID_GAP_PX;
  const desktop = Math.max(
    1,
    Math.round((PAGE_CONTENT_MAX_WIDTH_PX - gaps) / GRID_COLUMNS),
  );

  return [
    `(max-width: 767px) ${CARD_PHONE_WIDTH_PX}px`,
    `(min-width: 1280px) ${desktop}px`,
    `calc((100vw - ${GRID_SECTION_PADDING_PX * 2 + gaps}px) / ${GRID_COLUMNS})`,
  ].join(', ');
}

/**
 * The image a collection card shows: the staff photo, then the banner from collection metadata,
 * then the artwork committed to this repository, otherwise nothing (the card is omitted,
 * exactly as before). `alt` starts with the collection title, because on the home page it is
 * the only name the card's link has.
 *
 * A banner card declares the shared 1367 x 2048 portrait frame, not the banner's own shape:
 * the grid crops every card to that one frame, so the shape would change nothing, and the grid
 * must not make a network request per card to learn it.
 */
export function collectionCardArt(collection) {
  if (!collection) return null;

  if (collection.siteCard) {
    const { wideSrc, phoneSrc, alt } = collection.siteCard;
    return {
      src: wideSrc,
      phoneSrc,
      alt: [collection.name, alt].filter(Boolean).join(': '),
      width: BANNER_WIDTH,
      height: BANNER_HEIGHT,
      blurDataURL: null,
    };
  }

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
