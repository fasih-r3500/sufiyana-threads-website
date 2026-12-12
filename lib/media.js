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

export const MEDIA_BASE_URL = (
  process.env.NEXT_PUBLIC_MEDIA_BASE_URL || 'https://media.sufiyanathreads.com'
).replace(/\/+$/, '');

/** Hosts that only ever serve the media bucket without an edge cache. */
const UNCACHED_MEDIA_HOSTS = [/^pub-[a-z0-9]+\.r2\.dev$/i];

function mediaHost() {
  try {
    return new URL(MEDIA_BASE_URL).host;
  } catch {
    return null;
  }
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
