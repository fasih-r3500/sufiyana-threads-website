/**
 * Next.js configuration.
 *
 * Catalog images are absolute URLs served from object storage (R2). When
 * NEXT_PUBLIC_MEDIA_BASE_URL names that base, exactly that host is allowed for
 * `next/image`. Without it (local work, repository assets only) any https image
 * host is allowed so a store connection still renders.
 */

const mediaBase = process.env.NEXT_PUBLIC_MEDIA_BASE_URL;

function patternFor(base) {
  try {
    const url = new URL(base);
    return { protocol: url.protocol.replace(':', ''), hostname: url.hostname, pathname: '/**' };
  } catch {
    return null;
  }
}

const configured = mediaBase ? patternFor(mediaBase) : null;

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: configured ? [configured] : [{ protocol: 'https', hostname: '**' }],
  },
};

export default nextConfig;
