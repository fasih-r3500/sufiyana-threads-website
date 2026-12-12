import { getAllProducts, getCollections } from '@/lib/catalog';
import { productPath } from '@/lib/display';
import { SITE_URL } from '@/lib/site';

export const dynamic = 'force-dynamic';

/**
 * Sitemap: the static routes, every collection and every published product.
 * Drafts cannot appear here — the store API does not return them.
 */
export default async function sitemap() {
  const lastModified = new Date();

  const staticRoutes = ['/', '/shop', '/about', '/contact'].map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified,
    changeFrequency: 'weekly',
    priority: route === '/' ? 1 : 0.8,
  }));

  const [collections, products] = await Promise.all([getCollections(), getAllProducts()]);

  const collectionRoutes = collections.map((collection) => ({
    url: `${SITE_URL}/${collection.id}`,
    lastModified,
    changeFrequency: 'daily',
    priority: 0.9,
  }));

  const productRoutes = products.map((product) => ({
    url: `${SITE_URL}${productPath(product)}`,
    lastModified,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  return [...staticRoutes, ...collectionRoutes, ...productRoutes];
}
