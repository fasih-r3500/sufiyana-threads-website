import {
  DERIVATIVE_WIDTHS,
  MEDIA_BASE_URL,
  STAFF_PHOTO_PATH,
  STAFF_PHOTO_PREFIX,
} from './media-paths.mjs';

/**
 * One place for where product photography is served from.
 *
 * The store's own image URLs still point at the bucket's bare `*.r2.dev` host,
 * which Cloudflare serves without any edge cache. The media custom domain
 * (a Cloudflare zone in front of the same bucket) gives the identical object
 * with edge caching, so the storefront rewrites the host on the way out instead
 * of asking for a store migration.
 *
 * Override with NEXT_PUBLIC_MEDIA_BASE_URL. The rewrite is a no-op when a URL
 * already points at the media host, is relative, or lives on any other host.
 */

export { DERIVATIVE_WIDTHS, MEDIA_BASE_URL };

/** Hosts that only ever serve the media bucket without an edge cache. */
const UNCACHED_MEDIA_HOSTS = [/^pub-[a-z0-9]+\.r2\.dev$/i];

function mediaHost() {
  try {
    return new URL(MEDIA_BASE_URL).host;
  } catch {
    return null;
  }
}

const DERIVATIVE_FORMATS = new Set(['avif', 'webp']);

function derivativePath(pathname, width, format) {
  if (!Number.isInteger(width) || width <= 0) return null;
  if (!DERIVATIVE_FORMATS.has(format)) return null;
  const path = String(pathname ?? '').replace(/^\/+/, '');
  if (!path || path.startsWith('derived/')) return null;
  // URL parsing encodes spaces once; relative paths arrive raw, so encode only literal
  // spaces here, preserving mixed-case names and any already-encoded escapes.
  const safePath = path.replace(/ /g, '%20');
  return `derived/w${width}/${safePath}.${format}`;
}

/**
 * Map a catalog media URL to its pre-built derivative on the media host.
 *
 * `derived/w480/NB/ST-NB-001/IMG_5888.JPG.avif` keeps the original path's case and
 * extension; the bucket's bare `*.r2.dev` host is rewritten first. Relative paths and
 * URLs on other hosts return null so callers keep their original source.
 */
export function derivedMediaUrl(src, width, format = 'webp') {
  if (!src || typeof src !== 'string') return null;
  const rewritten = rewriteMediaHost(src);
  if (!/^https?:\/\//i.test(rewritten)) return null;

  let url;
  try {
    url = new URL(rewritten);
  } catch {
    return null;
  }

  const target = mediaHost();
  if (!target || url.host !== target) return null;

  const path = derivativePath(url.pathname, width, format);
  if (!path) return null;
  return `${MEDIA_BASE_URL}/${path}`;
}

/**
 * Map a staff photo to its pre-built derivative at the website's own address, or null for any
 * other image.
 *
 * Staff photos are the first photo of a page. On a slow phone line, opening a second connection
 * to the media host made that photo 0.5 to 2 seconds later than one served from the website.
 */
export function staffPhotoUrl(src, width, format = 'webp') {
  const path = derivedMediaUrl(src, width, format)?.replace(
    `${MEDIA_BASE_URL}/derived`,
    STAFF_PHOTO_PREFIX,
  );
  return path && STAFF_PHOTO_PATH.test(path) ? path : null;
}

/**
 * Map a relative public asset to its pre-built derivative beside the app.
 *
 * Local artwork (the collection banners and hero poster) is pre-encoded under
 * `public/derived/w<width>/<path>.<format>` instead of living in R2; the source extension
 * is dropped and the format appended (`/collection-banner-AC26.webp` ->
 * `/derived/w320/collection-banner-AC26.avif`).
 */
export function derivedLocalUrl(src, width, format = 'webp') {
  if (!src || typeof src !== 'string' || !src.startsWith('/') || src.startsWith('//')) return null;
  const clean = src.split(/[?#]/, 1)[0];
  const path = clean.replace(/^\/+/, '');
  const stem = path.replace(/\.[^./]+$/, '');
  if (!stem) return null;

  const derived = derivativePath(stem, width, format);
  if (!derived) return null;
  return `/${derived}`;
}

/**
 * ResponsiveImage props that paint a photo's phone crop up to `maxWidth` pixels, or nothing
 * when phones and computers share one photo.
 */
export function phoneCropProps({ src, phoneSrc }, maxWidth) {
  if (!phoneSrc || phoneSrc === src) return {};
  return {
    artSources: [{ src: phoneSrc, media: `(max-width: ${maxWidth}px)` }],
    defaultMedia: `(min-width: ${maxWidth + 1}px)`,
  };
}

/**
 * Point a bucket URL at the media domain. Anything else is returned untouched.
 */
export function rewriteMediaHost(url) {
  if (!url || typeof url !== 'string') return url;
  if (!/^https?:\/\//i.test(url)) return url;

  const target = mediaHost();
  if (!target) return url;

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }

  if (parsed.host === target) return url;
  if (!UNCACHED_MEDIA_HOSTS.some((pattern) => pattern.test(parsed.host))) return url;

  return `${MEDIA_BASE_URL}${parsed.pathname}${parsed.search}`;
}
