/**
 * Best sellers, read from the store backend's ranking route.
 *
 * `GET /store/best-sellers?limit=4` answers
 * `{ best_sellers: [{ product_id, units }], limit, window_days: 90 }`: the
 * published products with the most units sold in orders from the last 90 days,
 * canceled and draft orders left out. The route returns product ids and unit
 * counts only, never customer or order details; the counting lives in the store
 * backend, never in this repository.
 *
 * When the route is not deployed or cannot be reached, the list is empty and
 * the home Featured row shows its catalog-based Trending tab instead of Best
 * sellers, with no stand-in pieces. Requests use the same publishable key as
 * the catalog and reviews, are reused for an hour (see lib/shop-cache.js) and
 * are read-only.
 */

import { CACHE_TAGS, REUSE_SECONDS } from './shop-cache.js';

const BACKEND_URL = (process.env.MEDUSA_BACKEND_URL ?? '').replace(/\/+$/, '');
const PUBLISHABLE_KEY = process.env.MEDUSA_PUBLISHABLE_KEY ?? '';

const REQUEST_TIMEOUT_MS = 45_000;
const ATTEMPTS = 2;

export const bestSellersConfigured = Boolean(BACKEND_URL && PUBLISHABLE_KEY);

/**
 * The route body -> ranked `{ productId, units }` entries. Malformed rows are
 * dropped; a reordered body is sorted by units so the row order always matches
 * the ranking, with the route's tie order kept by the stable sort.
 */
export function rankingFromPayload(payload) {
  const list = payload?.best_sellers;
  if (!Array.isArray(list)) return [];

  const entries = [];
  for (const item of list) {
    const productId = typeof item?.product_id === 'string' ? item.product_id.trim() : '';
    const units = Number(item?.units);
    if (!productId || !Number.isFinite(units) || units <= 0) continue;
    entries.push({ productId, units, position: entries.length });
  }

  return entries
    .sort((a, b) => b.units - a.units || a.position - b.position)
    .map(({ productId, units }) => ({ productId, units }));
}

async function getJson(path) {
  let lastError = null;

  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(`${BACKEND_URL}${path}`, {
        headers: { 'x-publishable-api-key': PUBLISHABLE_KEY },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        next: { revalidate: REUSE_SECONDS, tags: [CACHE_TAGS.bestSellers] },
      });
      if (!response.ok) throw new Error(`Best sellers route responded ${response.status}`);
      return await response.json();
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error('Best sellers route request failed');
}

/**
 * @returns {{entries: Array<{productId: string, units: number}>, status: string}}
 */
export async function readBestSellers(limit = 4) {
  if (!bestSellersConfigured) return { entries: [], status: 'unconfigured' };

  try {
    const payload = await getJson(`/store/best-sellers?limit=${encodeURIComponent(limit)}`);
    return { entries: rankingFromPayload(payload), status: 'ready' };
  } catch {
    return { entries: [], status: 'unavailable' };
  }
}
