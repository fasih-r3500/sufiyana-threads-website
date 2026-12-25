import { MEDIA_BASE_URL, STAFF_PHOTO_REWRITE } from './lib/media-paths.mjs';

/**
 * Next.js configuration.
 *
 * Catalog images are served directly from the media host's pre-built derivatives through
 * ResponsiveImage, and staff photos from the same place through the rewrite below, so
 * next/image now handles only local site artwork: the header and footer logos, the About logo
 * and the product fallback image. The optimiser's width list is reduced to the same five
 * derivative widths so any remaining image requests match them; remote patterns stay for the
 * media host fallback.
 */

function patternFor(base) {
  try {
    const url = new URL(base);
    return { protocol: url.protocol.replace(':', ''), hostname: url.hostname, pathname: '/**' };
  } catch {
    return null;
  }
}

const configured = patternFor(MEDIA_BASE_URL);

// The bot check at Place order only accepts sufiyanathreads.com and its subdomains, so
// shoppers must leave these before the bag (its cookie is per host). Match exact names only:
// pull request previews are also vercel.app hosts. The bare project name is not currently
// served by this project; it is listed so that it redirects if it is assigned here.
const PRODUCTION_VERCEL_HOSTS = [
  'sufiyana-threads-website-nine.vercel.app',
  'sufiyana-threads-website-sufiyana.vercel.app',
  'sufiyana-threads-website-git-main-sufiyana.vercel.app',
  'sufiyana-threads-website.vercel.app',
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: configured ? [configured] : [],
    // Local logos and the product fallback still use next/image; catalog photos serve
    // pre-built AVIF and WebP derivatives straight from the media host.
    formats: ['image/webp', 'image/avif'],
    minimumCacheTTL: 60 * 60 * 24,
    qualities: [75],
    // All responsive catalog widths come pre-built in R2; the remaining local
    // next/image uses are limited to those same five widths (320 and 480 stay in
    // imageSizes because Next expects imageSizes smaller than deviceSizes).
    deviceSizes: [800, 1200, 1600],
    imageSizes: [320, 480],
  },
  async redirects() {
    return PRODUCTION_VERCEL_HOSTS.map((host) => ({
      source: '/:path*',
      has: [{ type: 'host', value: host }],
      destination: 'https://sufiyanathreads.com/:path*',
      // Temporary, so no browser keeps the redirect if an address changes hands.
      permanent: false,
    }));
  },
  async rewrites() {
    return [STAFF_PHOTO_REWRITE];
  },
  async headers() {
    return [
      {
        // Storefront baseline. No Content-Security-Policy here: the Meta pixel
        // needs its own allowance and is a later change.
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      {
        // File names are not content-hashed, so a re-encode can reuse a name:
        // cache for a day and revalidate rather than pinning a copy for a year.
        source: '/videos/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, must-revalidate' }],
      },
      {
        source: '/fonts/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, must-revalidate' }],
      },
      {
        // Local banner and poster derivatives are pre-built but not content-hashed,
        // so cache for a day and revalidate like the films and fonts.
        source: '/derived/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, must-revalidate' }],
      },
      {
        // Vercel keeps copies of rewritten files unasked only for projects made since 6 April
        // 2026, and a preview without this passed every request on to the media host. No
        // Cache-Control here: the media host sends its own, a year for a photo but four hours
        // for a missing file, and one rule for both would keep a missing file for a year.
        source: '/site-photos/:path*',
        headers: [{ key: 'x-vercel-enable-rewrite-caching', value: '1' }],
      },
    ];
  },
};

export default nextConfig;
