/**
 * Next.js configuration.
 *
 * Catalog images are absolute URLs served from object storage (R2). The image
 * optimiser only fetches remote images from the media host (NEXT_PUBLIC_MEDIA_BASE_URL,
 * defaulting to the Cloudflare-backed media domain); no other remote host is allowed.
 */

// Single configurable media base; everything (image allow-list, URL rewriting)
// derives from it. Defaults to the Cloudflare-backed media domain.
const mediaBase = process.env.NEXT_PUBLIC_MEDIA_BASE_URL || 'https://media.sufiyanathreads.com';

function patternFor(base) {
  try {
    const url = new URL(base);
    return { protocol: url.protocol.replace(':', ''), hostname: url.hostname, pathname: '/**' };
  } catch {
    return null;
  }
}

const configured = patternFor(mediaBase);

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: configured ? [configured] : [],
    // WebP first, AVIF enabled behind it. Measured on this machine: a cold AVIF
    // encode of one product image took 2.4 s against 0.27 s for WebP, and the
    // first visitor to each size pays that. The AVIF files are ~25% smaller, so
    // it stays available to clients that only accept AVIF, but WebP wins the tie
    // because server latency hurts the LCP far more than 25% of a 30 KB image.
    formats: ['image/webp', 'image/avif'],
    minimumCacheTTL: 60 * 60 * 24,
  },
  async headers() {
    return [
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
    ];
  },
};

export default nextConfig;
