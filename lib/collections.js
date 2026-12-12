/**
 * Collection artwork.
 *
 * A collection may carry its own banner in Medusa metadata (`metadata.banner_image`, written
 * by the importer); when it does, that image represents the collection everywhere.
 * Everything else keeps the artwork shipped with this repository.
 */

import { COLLECTION_BLUR } from './blur.js';

const BANNER_WIDTH = 1367;
const BANNER_HEIGHT = 2048;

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
 * The metadata banner as an image with its intrinsic size, or null. The importer's banners
 * are portraits of the same shape as the shipped artwork, so every surface that shows one
 * declares this size and none crops it to another shape.
 */
export function collectionBannerArt(collection) {
  if (!collection?.banner) return null;
  return { src: collection.banner, alt: collection.name, width: BANNER_WIDTH, height: BANNER_HEIGHT };
}

/**
 * The image a collection card shows: the banner from collection metadata when it has one,
 * otherwise the artwork committed to this repository, otherwise nothing (the card is
 * omitted, exactly as before). `alt` is always the collection title.
 */
export function collectionCardArt(collection) {
  if (!collection) return null;

  const banner = collectionBannerArt(collection);
  if (banner) return { ...banner, blurDataURL: null };

  const artwork = COLLECTION_ARTWORK[collection.id];
  if (!artwork) return null;

  return { ...artwork, blurDataURL: COLLECTION_BLUR[collection.id] ?? null };
}
