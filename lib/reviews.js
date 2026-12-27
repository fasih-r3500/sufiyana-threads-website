/**
 * Customer reviews, read from the store's review route.
 *
 * `GET /store/reviews?limit=N` returns the newest N reviews; `?sku=<SKU>` returns one
 * product's reviews plus `rating: { average, count }` (null when the product has
 * none). Both are read-only and use the same publishable key as the catalog.
 *
 * Two rules:
 *   - nothing about a review is ever committed to this repository: no names, no
 *     text, no snapshot of the rows. The storefront only renders what the route
 *     returns at request time;
 *   - when the route cannot be reached, the surfaces show an honest empty state.
 *     Ratings are omitted rather than invented, and the old imported numbers are
 *     never used as a fallback.
 *
 * The newest-reviews lists are reused for an hour and one product's reviews for a day
 * (see lib/shop-cache.js).
 */

import { CACHE_TAGS, PRODUCT_REVIEWS_REUSE_SECONDS, REUSE_SECONDS } from './shop-cache.js';

const BACKEND_URL = (process.env.MEDUSA_BACKEND_URL ?? '').replace(/\/+$/, '');
const PUBLISHABLE_KEY = process.env.MEDUSA_PUBLISHABLE_KEY ?? '';

const REQUEST_TIMEOUT_MS = 45_000;
const ATTEMPTS = 2;

export const reviewsConfigured = Boolean(BACKEND_URL && PUBLISHABLE_KEY);

function normalise(review) {
  if (!review) return null;
  return {
    id: review.id,
    productSku: review.product_sku,
    rating: Number(review.rating) || 0,
    comment: review.body ?? '',
    author: review.reviewer_name ?? '',
    date: review.reviewed_month ?? '',
  };
}

async function getJson(path, revalidate) {
  let lastError = null;

  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(`${BACKEND_URL}${path}`, {
        headers: { 'x-publishable-api-key': PUBLISHABLE_KEY },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        next: { revalidate, tags: [CACHE_TAGS.reviews] },
      });
      if (!response.ok) throw new Error(`Review route responded ${response.status}`);
      return await response.json();
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error('Review route request failed');
}

/**
 * @returns {{reviews: Array, rating: {average: number, count: number}|null, status: string}}
 */
export async function readReviews({ sku, limit } = {}) {
  if (!reviewsConfigured) return { reviews: [], rating: null, status: 'unconfigured' };

  const query = new URLSearchParams();
  if (sku) query.set('sku', sku);
  if (limit) query.set('limit', String(limit));

  try {
    const payload = await getJson(
      `/store/reviews${query.size ? `?${query}` : ''}`,
      sku ? PRODUCT_REVIEWS_REUSE_SECONDS : REUSE_SECONDS,
    );
    const rating = payload.rating
      ? { average: Number(payload.rating.average) || 0, count: Number(payload.rating.count) || 0 }
      : null;
    return {
      reviews: (payload.reviews ?? []).map(normalise).filter(Boolean),
      rating,
      status: 'ready',
    };
  } catch {
    return { reviews: [], rating: null, status: 'unavailable' };
  }
}

/** One request for the newest reviews across the shop; callers choose the limit (home 8, collection pages 50). */
export async function readLatestReviews(limit = 8) {
  return readReviews({ limit });
}

/** One request per product page. */
export async function readReviewsForSku(sku) {
  return readReviews({ sku });
}
