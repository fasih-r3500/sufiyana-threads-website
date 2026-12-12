import { cache } from 'react';
import fixturePayload from '@/data/fixtures/catalog.json';
import reviewsFixture from '@/data/fixtures/reviews.json';
import { catalogFromStore, readStoreCatalog, storeConfigured } from '@/lib/store';

/**
 * Catalog read layer for the storefront.
 *
 * Source of truth: the read-only Medusa store API (`lib/store.js`), which returns
 * published products only and PKR prices resolved through the Pakistan region.
 *
 * When no store connection is configured (local work without the backend, the
 * offline sample) the same reader builds the view models from
 * `data/fixtures/catalog.json`, a captured Store API response shape
 * (`/store/regions` plus `/store/products` with the fields `lib/store.js`
 * requests) holding sample values. That fixture is never used as a
 * fallback for a configured-but-unreachable store: an outage must not put sample
 * products on a live storefront.
 *
 * Money rules: PKR only, amounts are major units, sale prices come from the
 * store's sale price list.
 */

export function formatPkr(amount) {
  const value = Number(amount) || 0;
  return `PKR ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)}`;
}

/** Hero sale slide style: "Rs. 13,500". */
export function formatRs(amount) {
  const value = Number(amount) || 0;
  return `Rs. ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)}`;
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * The active catalog. `status` is one of:
 *   'ready'       — live store data
 *   'fixture'     — offline sample data (no store configured)
 *   'unavailable' — store configured but unreachable; show the loading state
 */
export const getCatalog = cache(async () => {
  if (!storeConfigured) return { ...catalogFromStore(fixturePayload), status: 'fixture' };
  const catalog = await readStoreCatalog();
  return { products: catalog.products, categories: catalog.categories, status: catalog.status };
});

/** True when the pages are rendering the offline sample instead of the store. */
export const usingFixtureCatalog = () => !storeConfigured;

export async function getAllProducts() {
  const { products } = await getCatalog();
  return products;
}

export async function getProductsByCollection(collectionId) {
  if (!collectionId) return [];
  const wanted = String(collectionId).toUpperCase();
  const products = await getAllProducts();
  return products.filter((product) => String(product.collectionId).toUpperCase() === wanted);
}

export async function getProduct(collectionId, sku) {
  if (!sku) return null;
  const products = await getAllProducts();
  const match = products.find(
    (product) => product.sku.toLowerCase() === String(sku).toLowerCase(),
  );
  if (!match) return null;
  if (
    collectionId &&
    String(match.collectionId).toUpperCase() !== String(collectionId).toUpperCase()
  ) {
    return null;
  }
  return match;
}

export async function getCollection(collectionId) {
  if (!collectionId) return null;
  const wanted = String(collectionId).toUpperCase();
  const products = await getProductsByCollection(wanted);
  if (products.length === 0) return null;
  return {
    id: wanted,
    handle: products[0].collectionHandle,
    name: products[0].collectionName || wanted,
    products,
    onSale: products.some((product) => product.onSale),
  };
}

export async function getCollections() {
  const { categories } = await getCatalog();
  return categories;
}

/** Products with an active sale price, biggest discount first (home "Featured"). */
export async function getFeaturedSaleProducts(limit = 8) {
  const products = await getAllProducts();
  return products
    .filter((product) => product.onSale)
    .sort((a, b) => (b.discount ?? 0) - (a.discount ?? 0))
    .slice(0, limit);
}

/** Newest arrivals: the store returns products newest-first. */
export async function getNewArrivals(limit = 24) {
  const products = await getAllProducts();
  return products.slice(0, limit);
}

/**
 * Customer reviews.
 *
 * The store holds no review text, and the review service the previous site used
 * is not part of this port. Sample reviews are therefore only available while
 * the page runs on the offline fixture; connected to the store the section
 * renders its empty state rather than showing invented testimonials.
 */
export async function getLatestReviews(limit = 8) {
  if (!usingFixtureCatalog()) return [];
  const products = await getAllProducts();
  return (reviewsFixture.reviews ?? [])
    .map((review) => {
      const product = products.find((entry) => entry.sku === review.product_sku);
      if (!product) return null;
      return {
        ...review,
        productSku: product.sku,
        image: product.thumbnail,
        href: `/${product.collectionId}/${product.sku}`,
      };
    })
    .filter(Boolean)
    .slice(0, limit);
}

export async function getReviewsForSku(sku) {
  if (!usingFixtureCatalog()) return [];
  return (reviewsFixture.reviews ?? []).filter((review) => review.product_sku === sku);
}
