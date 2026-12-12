/**
 * Display rules the storefront applies on top of store data.
 *
 * Everything here is presentation: the store keeps its own values untouched, and
 * a marketing rename is a one-line change in this file.
 */

/**
 * Collection titles shown on the storefront, by collection id.
 *
 * The captain's rule: for SC26 the storefront shows the marketing name
 * "Season End Sale" while the store's own collection title stays as imported.
 * To rename a collection for display later, edit this map (or delete an entry to
 * fall back to the title stored in Medusa).
 */
export const COLLECTION_DISPLAY_NAMES = {
  SC26: 'Season End Sale',
};

export function collectionDisplayName(collectionId, storedName) {
  if (!collectionId) return storedName;
  return COLLECTION_DISPLAY_NAMES[String(collectionId).toUpperCase()] ?? storedName;
}

/**
 * The URL segment for a product that belongs to no collection. Every product
 * link goes through `productPath`, so no surface builds a path from an empty
 * segment; the product route resolves this segment by SKU alone.
 */
export const SHOP_SEGMENT = 'shop';

export function collectionPath(product) {
  return `/${product.collectionId || SHOP_SEGMENT}`;
}

export function productPath(product) {
  return `${collectionPath(product)}/${product.sku}`;
}

/**
 * "New Arrival" window, in days, measured from the product's original creation
 * date (`metadata.source_created_at`, the Supabase row's created_at carried
 * through the import; the store's own created_at is the import timestamp and
 * therefore useless for this rule).
 *
 * 120 days reproduces the live shop's behaviour today: ST-SC26-051 (106 days
 * old) carries the badge, ST-NB-001 (208 days) does not.
 */
export const NEW_ARRIVAL_WINDOW_DAYS = 120;

export function isNewArrival(createdAt, now = Date.now()) {
  if (!createdAt) return false;
  const created = new Date(createdAt).getTime();
  if (Number.isNaN(created)) return false;
  return now - created <= NEW_ARRIVAL_WINDOW_DAYS * 24 * 60 * 60 * 1000;
}
