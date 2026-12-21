import { collectionCardArt, orderedCollections } from './collections.js';
import { collectionDisplayName, productPath } from './display.js';
import { homeCollectionFacts } from './home.js';
import { readLatestReviews } from './reviews.js';
import { belongsToCollection } from './store.js';

/**
 * Server data for the collection page below the banner:
 *   - Customer reviews: one request for the newest 50 shop reviews, this
 *     collection's pieces first by SKU, then the shop's newest, up to 8;
 *   - More collections: every other collection in the shared order with its
 *     card art and facts line from the catalog.
 *
 * No review text or reviewer name is stored in this repository; everything is
 * read from the review route and catalog at request time.
 */

/** The review route returns at most 50 rows; one request feeds every collection page. */
export const COLLECTION_REVIEW_REQUEST_LIMIT = 50;

/** The reviews carousel shows at most eight quotes. */
export const COLLECTION_REVIEW_SHOW_LIMIT = 8;

/**
 * One request for the newest 50 shop reviews, then join and order them for one
 * collection page. Reviews whose product is not published are dropped because
 * they cannot show a piece.
 */
export async function loadCollectionReviews({
  collectionId,
  products = [],
  limit = COLLECTION_REVIEW_SHOW_LIMIT,
} = {}) {
  const { reviews } = await readLatestReviews(COLLECTION_REVIEW_REQUEST_LIMIT);
  return buildCollectionReviews({ collectionId, products, reviews, limit });
}

/**
 * Join review rows to published pieces, put this collection's pieces first by SKU
 * membership, then the rest of the shop's newest reviews, and cap the carousel.
 * Reviews whose product is not published are dropped because they cannot show a piece.
 */
export function buildCollectionReviews({
  collectionId,
  products = [],
  reviews = [],
  limit = COLLECTION_REVIEW_SHOW_LIMIT,
} = {}) {
  const wantedId = String(collectionId ?? '').toUpperCase();
  const productBySku = new Map(
    (Array.isArray(products) ? products : [])
      .filter((product) => product?.sku)
      .map((product) => [String(product.sku).toUpperCase(), product]),
  );

  const joined = [];
  for (const review of Array.isArray(reviews) ? reviews : []) {
    const product = productBySku.get(String(review?.productSku ?? '').toUpperCase());
    if (!product) continue;
    joined.push({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      author: review.author,
      date: review.date,
      fromCollection: belongsToCollection(product, wantedId),
      piece: {
        sku: product.sku,
        name: product.name ?? product.title,
        urdu: product.urdu ?? '',
        subtitle: product.subtitle ?? '',
        thumbnail: product.thumbnail ?? null,
        href: productPath(product),
        collectionId: product.collectionId,
        collectionName: product.collectionDisplayName ?? product.collectionId,
      },
    });
  }

  const own = joined.filter((review) => review.fromCollection);
  const fallback = joined.filter((review) => !review.fromCollection);
  return [...own, ...fallback].slice(0, limit);
}

/**
 * Every other collection in the shared order with card art and its facts line,
 * reusing the home page's facts rule so both surfaces say the same counts and prices.
 */
export function buildMoreCollections({ collectionId, collections = [], products = [] } = {}) {
  const currentId = String(collectionId ?? '').toUpperCase();
  const allProducts = Array.isArray(products) ? products : [];

  return orderedCollections(Array.isArray(collections) ? collections : [])
    .filter((collection) => String(collection.id).toUpperCase() !== currentId)
    .map((collection) => {
      const id = String(collection.id).toUpperCase();
      const name = collectionDisplayName(id, collection.name);
      const art = collectionCardArt({ ...collection, name });
      if (!art) return null;
      const members = allProducts.filter((product) => belongsToCollection(product, id));
      const onSale =
        collection.onSale ?? members.some((product) => product.onSale === true);
      const facts = homeCollectionFacts({ onSale }, members);
      return {
        id,
        name,
        href: collection.href || `/${id}`,
        art,
        facts,
      };
    })
    .filter(Boolean);
}
