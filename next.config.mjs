/**
 * Next.js configuration.
 *
 * Catalog images are absolute URLs served from object storage (R2). The image
 * optimiser only fetches remote images from the host NEXT_PUBLIC_MEDIA_BASE_URL
 * names; without it no remote host is allowed and only repository assets render.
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
    remotePatterns: configured ? [configured] : [],
  },
};

export default nextConfig;
