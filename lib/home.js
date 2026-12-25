import { collectionDisplayName } from './display.js';
import { formatPkr } from './money.js';
import { collectionCardArt, collectionWidePhoto, orderedCollections } from './collections.js';
import { SALE_TAG_TEXT } from './site.js';
import { belongsToCollection } from './store.js';
import {
  COLLECTION_POOL_SIZE,
  FEATURED_POOL_SIZE,
  FEATURED_SIZE,
} from './home-constants.js';

/**
 * Home page view data below the hero, computed from the live catalog:
 * the Featured row, the highlighted collection pair and the other collections'
 * cards. Nothing here stores a product count, price or name; every fact is
 * derived from the products and collections the store returned.
 */

export { FEATURED_SIZE };

/** The two collections shown as tall look photos above the other collections. */
export const HIGHLIGHTED_COLLECTION_IDS = ['WC26', 'SC26'];

/** The four newest pieces: the catalog is already ordered newest arrival first. */
export function newArrivalRow(products = [], limit = FEATURED_SIZE) {
  return (Array.isArray(products) ? products : []).slice(0, limit);
}

/**
 * Route ranking joined to published catalog pieces, in ranked order and
 * without duplicates. Product ids are Medusa product ids; an id the catalog
 * no longer publishes is skipped.
 */
export function pickBestSellers(products = [], ranking = [], limit = FEATURED_SIZE) {
  const byId = new Map(
    (Array.isArray(products) ? products : []).map((product) => [String(product.id), product]),
  );
  const seen = new Set();
  const picked = [];

  for (const entry of Array.isArray(ranking) ? ranking : []) {
    const id = String(entry?.productId ?? '');
    if (!id || seen.has(id)) continue;
    const product = byId.get(id);
    if (!product) continue;
    seen.add(id);
    picked.push(product);
    if (picked.length >= limit) break;
  }

  return picked;
}

/**
 * Best sellers returns the ranked catalog pieces up to `limit`, but only when
 * at least four resolve. Fewer than four means no real ranking to stand on, so
 * the caller falls back to the Trending row rather than showing a short set.
 */
export function bestSellerRow(products = [], ranking = [], limit = FEATURED_POOL_SIZE) {
  const picked = pickBestSellers(products, ranking, limit);
  return picked.length >= FEATURED_SIZE ? picked : [];
}

/**
 * Trending fallback while the store has fewer than four counted best sellers:
 * on-sale pieces first with the largest live discount leading, then the rest in
 * catalog order (newest first). Pieces in the initial New arrivals row are left
 * out so the two Featured tabs do not open on the same four cards. This reads
 * only live catalog fields and needs no additional backend route.
 */
export function trendingRow(
  products = [],
  limit = FEATURED_POOL_SIZE,
  exclude = [],
) {
  const excluded = new Set(
    (Array.isArray(exclude) ? exclude : [])
      .map((item) => (typeof item === 'string' ? item : item?.sku))
      .filter(Boolean),
  );

  return (Array.isArray(products) ? products : [])
    .map((product, index) => ({ product, index }))
    .filter(({ product }) => !excluded.has(product?.sku))
    .sort((a, b) => {
      const aDiscount = a.product?.onSale ? Number(a.product?.discount) || 0 : 0;
      const bDiscount = b.product?.onSale ? Number(b.product?.discount) || 0 : 0;
      return bDiscount - aDiscount || a.index - b.index;
    })
    .slice(0, limit)
    .map(({ product }) => product);
}

function numberOrNull(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * One fact line for a highlighted collection, from its own catalog pieces:
 * "14 pieces, from PKR 7,500." for a regular collection and
 * "13 pieces at PKR 6,500, down from PKR 13,500." for a sale collection.
 */
export function homeCollectionFacts(collection = {}, products = []) {
  const members = Array.isArray(products) ? products : [];
  const count = members.length;
  if (count === 0) return '';

  const effective = members
    .map((product) => numberOrNull(product?.salePrice ?? product?.price))
    .filter((price) => price !== null);
  const original = members
    .map((product) => numberOrNull(product?.price))
    .filter((price) => price !== null);
  const from = effective.length ? Math.min(...effective) : null;
  if (from === null) return '';

  const was = original.length ? Math.min(...original) : null;
  const pieceWord = count === 1 ? 'piece' : 'pieces';

  if (collection.onSale) {
    let facts = `${count} ${pieceWord} at ${formatPkr(from)}`;
    if (was !== null && was > from) facts += `, down from ${formatPkr(was)}`;
    return `${facts}.`;
  }

  return `${count} ${pieceWord}, from ${formatPkr(from)}.`;
}

/**
 * The Collections section below the Featured row:
 *   - `pair`: the two highlighted collections as look photos, each carrying a
 *     pool of pieces under it (the rail starts with three and loads more on
 *     scroll). Pieces initially shown in the Featured row (either tab) are
 *     skipped, and the look photo comes from the first remaining piece with a
 *     photo, else any member piece with a photo, else the collection crop.
 *   - `more`: every other collection that has card art, in the shared
 *     collection order, using the shop's own card art.
 */
export function buildHomeCollections({
  collections = [],
  products = [],
  featuredProducts = [],
} = {}) {
  const ordered = orderedCollections(Array.isArray(collections) ? collections : []);
  const allProducts = Array.isArray(products) ? products : [];
  const featuredSkus = new Set(
    (Array.isArray(featuredProducts) ? featuredProducts : [])
      .map((product) => product?.sku)
      .filter(Boolean),
  );

  const highlighted = HIGHLIGHTED_COLLECTION_IDS.map((id) =>
    ordered.find((collection) => String(collection.id).toUpperCase() === id),
  ).filter(Boolean);

  const pair = highlighted.map((collection) => {
    const id = String(collection.id).toUpperCase();
    const members = allProducts.filter((product) => belongsToCollection(product, id));
    const withoutFeatured = members.filter((product) => !featuredSkus.has(product.sku));
    const lookPiece =
      withoutFeatured.find((product) => product.thumbnail) ??
      members.find((product) => product.thumbnail) ??
      null;
    const name = collectionDisplayName(id, collection.name);

    return {
      id,
      name,
      href: collection.href || `/${id}`,
      tag: collection.onSale ? SALE_TAG_TEXT : null,
      facts: homeCollectionFacts({ onSale: collection.onSale }, members),
      cta: collection.onSale ? 'Shop the sale' : 'Shop the collection',
      lookSrc: lookPiece?.thumbnail ?? collectionWidePhoto(collection, id),
      items: withoutFeatured.slice(0, COLLECTION_POOL_SIZE),
    };
  });

  const pairIds = new Set(pair.map((item) => item.id));
  const more = ordered
    .filter((collection) => !pairIds.has(String(collection.id).toUpperCase()))
    .map((collection) => {
      const id = String(collection.id).toUpperCase();
      const name = collectionDisplayName(id, collection.name);
      const art = collectionCardArt({ ...collection, name });
      if (!art) return null;
      return {
        id,
        name,
        href: collection.href || `/${id}`,
        art,
      };
    })
    .filter(Boolean);

  return { pair, more };
}
