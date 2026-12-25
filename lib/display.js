/**
 * Display rules the storefront applies on top of store data.
 *
 * Everything here is presentation: the store keeps its own values untouched, and
 * a marketing rename is made here, and in the menus' built-in list (`MENU.collections.builtIn`
 * in `lib/site.js`), which shows until the shop answers.
 */

/**
 * Collection titles shown on the storefront, by collection id.
 *
 * The captain's rule: for SC26 the storefront shows the marketing name
 * "Season End Sale" while the store's own collection title stays as imported.
 * To rename a collection for display later, edit this map (or delete an entry to
 * fall back to the title stored in Medusa). Give `MENU.collections.builtIn` in `lib/site.js`
 * the same name, without the word Collection.
 */
export const COLLECTION_DISPLAY_NAMES = {
  SC26: 'Season End Sale',
};

export function collectionDisplayName(collectionId, storedName) {
  if (!collectionId) return storedName;
  return COLLECTION_DISPLAY_NAMES[String(collectionId).toUpperCase()] ?? storedName;
}

/**
 * Product naming for the shop's chosen naming scheme (a short design name over
 * the description line, with the Urdu script style).
 *
 * Medusa holds each product's design name in `title`, the description line in
 * `subtitle` and the Urdu spelling in `metadata.name_urdu`. A product whose
 * title is still the importer's derived code title (or that carries the
 * derived-title marker) falls back to its SKU, so a half-renamed product never
 * shows a code-based title as a name.
 */
export function isCodeBasedTitle(title, sku, metadata = {}) {
  if (metadata?.title_is_derived === true) return true;
  const name = String(title ?? '').trim();
  const code = String(sku ?? '').trim();
  if (!name) return true;
  if (!code) return false;
  return name.toUpperCase().includes(code.toUpperCase());
}

export function productNameFields({ title, subtitle, sku, metadata } = {}) {
  const code = String(sku ?? '').trim();
  const rawTitle = String(title ?? '').trim();
  const codeBased = isCodeBasedTitle(rawTitle, code, metadata);
  return {
    name: codeBased ? code : rawTitle,
    subtitle: String(subtitle ?? '').trim(),
    urdu: typeof metadata?.name_urdu === 'string' ? metadata.name_urdu.trim() : '',
    codeBased,
  };
}

/** The text a buyer reads for a product: "Zaitoon, olive green silk 3-piece suit". */
export function productLabel(product) {
  const name = product?.name ?? product?.title ?? '';
  const rawSubtitle = String(product?.subtitle ?? '').trim();
  if (!rawSubtitle) return name;
  const subtitle = rawSubtitle.charAt(0).toLowerCase() + rawSubtitle.slice(1);
  return `${name}, ${subtitle}`;
}

/** The label plus the SKU when the SKU is not already the label (code fallback). */
export function productReference(product) {
  const label = productLabel(product);
  const sku = String(product?.sku ?? '').trim();
  return sku && label !== sku ? `${label} (SKU ${sku})` : label;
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
