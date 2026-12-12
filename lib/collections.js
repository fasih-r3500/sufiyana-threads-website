/**
 * Collection artwork.
 *
 * The live collections grid pairs each collection with a tall banner image
 * (1367 x 2048). The pre-sized webp variants are kept alongside the originals so
 * the grid stays light on small screens without adding an image service.
 */

const BANNER_WIDTH = 1367;
const BANNER_HEIGHT = 2048;

export const COLLECTION_ARTWORK = {
  AC26: {
    alt: 'Autumn Collection 2026',
    src: '/collection-banner-AC26.png',
    srcSet: '/collection-banner-AC26-480.webp 480w, /collection-banner-AC26-900.webp 900w',
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
  },
  MD: {
    alt: 'Modest Collection',
    src: '/collection-banner-MD.jpg',
    srcSet: '/collection-banner-MD.jpg 1367w',
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
  },
  SC26: {
    alt: 'Season End Sale',
    src: '/collection-banner-EOS.jpg',
    srcSet: '/collection-banner-EOS.jpg 1367w',
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
  },
  NB: {
    alt: "Nabeeha's Collection",
    src: '/collection-banner-NB.png',
    srcSet: '/collection-banner-NB-480.webp 480w, /collection-banner-NB-900.webp 900w',
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
  },
  AT: {
    alt: 'Artisan Collection',
    src: '/collection-banner-AT.png',
    srcSet: '/collection-banner-AT-480.webp 480w, /collection-banner-AT-900.webp 900w',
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
