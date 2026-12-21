import { collectionDisplayName } from './display.js';
import { formatPkr } from './money.js';
import {
  SALE_TAG_TEXT,
  collectionCardArt,
  collectionWidePhoto,
  orderedCollections,
} from './collections.js';
import { belongsToCollection } from './store.js';

/**
 * Home page view data below the hero, computed from the live catalog:
 * the Featured row, the highlighted collection pair and the other collections'
 * cards. Nothing here stores a product count, price or name; every fact is
 * derived from the products and collections the store returned.
 */

/** Cards in the Featured row and the Best sellers threshold. */
export const FEATURED_SIZE = 4;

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
 * The Best sellers tab only appears with a full row: four catalog pieces in
 * ranked order. Fewer than four resolved pieces returns no row, so the tab
 * stays hidden rather than showing a short or stand-in set.
 */
export function bestSellerRow(products = [], ranking = [], limit = FEATURED_SIZE) {
  const picked = pickBestSellers(products, ranking, limit);
  return picked.length >= limit ? picked : [];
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
 *   - `pair`: the two highlighted collections as look photos, each with its
 *     three pieces under it. Pieces already in the Featured row (either tab)
 *     are skipped, and the look photo comes from the first remaining piece
 *     with a photo, else any member piece with a photo, else the collection
 *     crop.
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
      lookAlt: name,
      items: withoutFeatured.slice(0, 3),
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
