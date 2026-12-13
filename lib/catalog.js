import { cache } from 'react';
import fixturePayload from '@/data/fixtures/catalog.json';
import { measureBannerSize } from './banner-dimensions.js';
import {
  belongsToCollection,
  catalogFromStore,
  featuredSaleProducts,
  findProduct,
  readStoreCatalog,
  storeConfigured,
} from '@/lib/store';
import { readLatestReviews, readReviewsForSku } from '@/lib/reviews';
import { collectionDisplayName, productPath } from '@/lib/display';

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
  return {
    products: catalog.products ?? [],
    collections: catalog.collections ?? [],
    status: catalog.status,
  };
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
  return findProduct(await getAllProducts(), collectionId, sku);
}

export async function getCollection(collectionId) {
  if (!collectionId) return null;
  const wanted = String(collectionId).toUpperCase();
  const { collections, products } = await getCatalog();

  // A URL may arrive with the id (SC26) or the store handle (sc26); the handle is
  // only used to find the collection, never to decide membership.
  const collection = collections.find(
    (entry) => entry.id === wanted || String(entry.handle).toUpperCase() === wanted,
  );

  // One membership rule: products whose Medusa collection id is this collection.
  const members = products.filter((product) => belongsToCollection(product, wanted));

  if (!collection && members.length === 0) return null;

  const banner = collection?.banner ?? null;

  return {
    id: wanted,
    handle: collection?.handle ?? wanted.toLowerCase(),
    // The marketing title (see lib/display.js) is what the storefront shows; the
    // store's own collection title is left untouched.
    name: collectionDisplayName(
      wanted,
      collection?.name ?? members[0]?.collectionName ?? wanted,
    ),
    products: members,
    onSale: members.some((product) => product.onSale),
    // Validated banner from the collection's own record; absent/malformed stays null and
    // the page keeps its fallback.
    banner,
    // The banner's real shape (see lib/banner-dimensions.js), so the page never declares
    // one size for every banner.
    bannerSize: await bannerSizeFor(banner, collection?.bannerSize),
  };
}

export async function getCollections() {
  const { collections } = await getCatalog();
  if (!collections.some((collection) => collection.banner && !collection.bannerSize)) {
    return collections;
  }

  return Promise.all(
    collections.map(async (collection) => ({
      ...collection,
      bannerSize: await bannerSizeFor(collection.banner, collection.bannerSize),
    })),
  );
}

/**
 * A collection banner's shape: whatever the import recorded in metadata, otherwise one
 * measurement of the image, remembered for the life of the process. A banner whose shape
 * cannot be established reports null, and the page keeps its previous fallback rather than
 * laying the image out at a guessed shape.
 */
async function bannerSizeFor(banner, recorded) {
  if (!banner) return null;
  return recorded ?? (await measureBannerSize(banner));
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
        href: productPath(product),
      };
    })
    .filter(Boolean);
}

/** One product's reviews plus its rating (null when the product has none). */
export async function getReviewsForSku(sku) {
  const { reviews, rating } = await readReviewsForSku(sku);
  return { reviews, rating };
}
