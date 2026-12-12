import { SITE_URL } from '@/lib/site';

/**
 * robots.txt — the same posture as the live storefront: everything crawlable
 * except the transactional routes, with the sitemap advertised.
 */
export default function robots() {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/cart', '/checkout', '/account', '/admin'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
