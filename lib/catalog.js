import { cache } from 'react';
import fixturePayload from '@/data/fixtures/catalog.json';
import { catalogFromStore, featuredSaleProducts, readStoreCatalog, storeConfigured } from '@/lib/store';
import { readLatestReviews, readReviewsForSku } from '@/lib/reviews';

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
    // The marketing title (see lib/display.js) is what the storefront shows;
    // the store's own collection title is left untouched.
    name: products[0].collectionDisplayName || products[0].collectionName || wanted,
    products,
    onSale: products.some((product) => product.onSale),
  };
}

export async function getCollections() {
  const { categories } = await getCatalog();
  return categories;
}

/** The home "Featured" carousel and the hero Season End slide. */
export async function getFeaturedSaleProducts(limit = 8) {
  return featuredSaleProducts(await getAllProducts(), limit);
}

/** Newest arrivals: the catalog is ordered by original creation date, newest first. */
export async function getNewArrivals(limit = 24) {
  const products = await getAllProducts();
  return products.slice(0, limit);
}

/**
 * Customer reviews.
 *
 * Read from the store's review route (see `lib/reviews.js`) — never from a
 * committed fixture, so no reviewer name or review text lives in this repository.
 * The home list is one request for the newest reviews, joined to the catalog for
 * the product image and link; reviews whose product is not published are dropped.
 */
export async function getLatestReviews(limit = 8) {
  const { reviews } = await readLatestReviews(limit);
  const products = await getAllProducts();

  return reviews
    .map((review) => {
      const product = products.find((entry) => entry.sku === review.productSku);
      if (!product) return null;
      return {
        ...review,
        image: product.thumbnail,
        href: `/${product.collectionId}/${product.sku}`,
      };
    })
    .filter(Boolean);
}

/** One product's reviews plus its rating (null when the product has none). */
export async function getReviewsForSku(sku) {
  const { reviews, rating } = await readReviewsForSku(sku);
  return { reviews, rating };
}
