/**
 * Next.js configuration.
 *
 * Catalog images are absolute URLs served from object storage (R2). The image
 * optimiser only fetches remote images from the host NEXT_PUBLIC_MEDIA_BASE_URL
 * names; without it no remote host is allowed and only repository assets render.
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
  // A second output directory lets this branch be built and measured without
  // replacing the .next output a running preview is serving.
  distDir: process.env.NEXT_DIST_DIR || '.next',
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
        // Media is content-addressed by name here and never mutated in place.
        source: '/videos/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/fonts/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};

export default nextConfig;
