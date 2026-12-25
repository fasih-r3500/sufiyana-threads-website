/**
 * What the pages and next.config.mjs share about where photos are served from.
 *
 * An .mjs file on purpose: package.json names no module type, so Node prints a warning when
 * next.config.mjs loads an ES module ending in .js, and Next's config test helper crashes on it.
 */

export const MEDIA_BASE_URL = (
  process.env.NEXT_PUBLIC_MEDIA_BASE_URL || 'https://media.sufiyanathreads.com'
).replace(/\/+$/, '');

/**
 * Widths pre-built for every catalog image under R2's `derived/w<width>/` prefix.
 * The same five widths drive ResponsiveImage's srcset for remote and pre-encoded
 * local artwork.
 */
export const DERIVATIVE_WIDTHS = Object.freeze([320, 480, 800, 1200, 1600]);

export const STAFF_PHOTO_PREFIX = '/site-photos';

const WIDTH_FOLDERS = DERIVATIVE_WIDTHS.map((width) => `w${width}`).join('|');

/**
 * A pre-built size of a photo staff upload on the Site images page, as the store names it: for
 * example `site-banner-WC26-phone-<26-character id>.jpg.avif`. Every upload gets a new id, so a
 * name never changes its picture and may be cached for a year. The link-sharing picture is left
 * out: chat apps read it at its full address.
 */
const STAFF_PHOTO_FILE =
  'site-(?:(?:hero|banner|card|about)(?:-[A-Za-z0-9]+)?|menu(?:-[A-Za-z0-9]+){1,2})-(?:computer|phone)-[0-9A-Z]{26}\\.(?:jpg|png|webp)\\.(?:avif|webp)';

export const STAFF_PHOTO_PATH = new RegExp(
  `^${STAFF_PHOTO_PREFIX}/(?:${WIDTH_FOLDERS})/${STAFF_PHOTO_FILE}$`,
);

/**
 * Serves staff photos from the website's own address.
 *
 * It must never become an open proxy, so it names every size and the whole file name, and reads
 * from the media host alone.
 */
export const STAFF_PHOTO_REWRITE = {
  source: `${STAFF_PHOTO_PREFIX}/:width(${WIDTH_FOLDERS})/:file(${STAFF_PHOTO_FILE})`,
  destination: `${MEDIA_BASE_URL}/derived/:width/:file`,
};
