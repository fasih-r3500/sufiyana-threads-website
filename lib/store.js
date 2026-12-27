import { categoryKey } from './collection-banner.js';
import { parseBannerImage, resolveSizeChart } from './collection-extras.js';
import {
  SHOP_SEGMENT,
  collectionDisplayName,
  isNewArrival,
  productNameFields,
} from './display.js';
import { rewriteMediaHost } from './media.js';
import { CACHE_TAGS, REUSE_SECONDS } from './shop-cache.js';

/**
 * Read-only store API client.
 *
 * The storefront reads the published catalog from the Medusa store API with the
 * publishable key. Two rules are absolute here:
 *
 *   1. Read-only. Only `GET /store/...` requests are made — no cart, no
 *      checkout, no admin call, no write of any kind.
 *   2. PKR only. Prices are resolved through the Pakistan region, so the store
 *      API returns PKR amounts and no other currency can leak into the UI.
 *
 * The machine behind the API auto-suspends when idle, so the first request after
 * a quiet spell can take tens of seconds. Every call is given a generous
 * timeout, retried once, and a failure surfaces as `status: 'unavailable'`
 * rather than an exception, so a page can show a loading/retry state instead of
 * an error page.
 */

const BACKEND_URL = (process.env.MEDUSA_BACKEND_URL ?? '').replace(/\/+$/, '');
const PUBLISHABLE_KEY = process.env.MEDUSA_PUBLISHABLE_KEY ?? '';

/** True when the store connection is configured; otherwise fixtures are used. */
export const storeConfigured = Boolean(BACKEND_URL && PUBLISHABLE_KEY);

const REQUEST_TIMEOUT_MS = 45_000;
const ATTEMPTS = 2;

/**
 * The collections request asks for its fields explicitly, and `metadata` is the whole reason.
 *
 * Measured against the live Store API (2026-12-13): plain `GET /store/collections?limit=100`
 * answers `created_at,external_id,handle,id,title,updated_at` and **drops `metadata` entirely**,
 * so the importer's banner and size chart never reach a page. The same request with the field
 * list below answers `metadata` on every collection. The parameter is therefore load-bearing,
 * not a tidy-up.
 *
 * The offline fixture in `data/fixtures/catalog.json` does carry `metadata` on every collection,
 * because it was captured with this field list. It is sample data for working without a store,
 * never evidence about the live projection - reading it as such is exactly how a review once
 * concluded this parameter was unnecessary and dropped it, which removed the WC26 banner and
 * chart and took WC26 off the home grid.
 */
export const COLLECTION_FIELDS = 'id,title,handle,external_id,metadata';

/** The collections request the catalog load makes, field list included. */
export function collectionsPath(limit = 100) {
  return `/store/collections?limit=${limit}&fields=${COLLECTION_FIELDS}`;
}

// Medusa's `fields` list replaces its default product fields when any entry is
// unmodified (no `+`, `-`, `*` or space): plain `title` or `subtitle` drops
// `thumbnail`, `*images` and `description`, leaving blank product photos. The
// `+` modifier adds these fields while keeping the defaults.
const PRODUCT_FIELDS = [
  '+title',
  '+subtitle',
  '*collection',
  '*categories',
  '*variants',
  '*variants.calculated_price',
  '*options',
  '+metadata',
  '+variants.inventory_quantity',
].join(',');

let cache = { at: 0, value: null };
let inFlight = null;

/** `readAt` is lowered to the age of the answer, which a saved fetch copy keeps in `date`. */
async function getJson(path, answers) {
  let lastError = null;

  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(`${BACKEND_URL}${path}`, {
        headers: { 'x-publishable-api-key': PUBLISHABLE_KEY },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        // The Data Cache is what lets the pages be prerendered and revalidated instead
        // of rendered on every request.
        next: { revalidate: REUSE_SECONDS, tags: [CACHE_TAGS.catalog] },
      });

      if (!response.ok) {
        throw new Error(`Store API responded ${response.status}`);
      }

      const body = await response.json();
      const sentAt = Date.parse(response.headers?.get('date') ?? '');
      if (sentAt < answers.readAt) answers.readAt = sentAt;
      return body;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error('Store API request failed');
}

function pkrPrice(variant, regionCurrency) {
  const price = variant?.calculated_price;
  if (!price || price.currency_code !== regionCurrency) return null;

  const amount = Number(price.calculated_amount);
  const original = Number(price.original_amount);

  if (price.is_calculated_price_price_list && Number.isFinite(original) && original > amount) {
    return { price: original, salePrice: amount };
  }

  return { price: Number.isFinite(original) && original > 0 ? original : amount, salePrice: null };
}

/**
 * Store product -> the view model the pages render.
 *
 * Stock uses the shared inventory pool quantity the store reports per variant.
 * A product with no stock is still orderable when its variants allow backorder
 * (made to order); otherwise it is sold out. Drafts never reach here — the
 * store API does not return them.
 */
function toProductView(product, regionCurrency) {
  const metadata = product.metadata ?? {};
  const variants = product.variants ?? [];
  // A product with no Medusa collection gets an empty id and is linked under
  // the reserved `shop` segment (see productPath in lib/display.js).
  const collection = product.collection ?? null;
  // ONE rule: a product's collection is its Medusa collection. No category
  // metadata, no handle, no second guess.
  const collectionId = collectionIdOf(collection);
  // A product-level chart wins over the collection's (see lib/collection-extras.js).
  const sizeChart = resolveSizeChart(metadata, collection?.metadata);

  const prices = variants.map((variant) => pkrPrice(variant, regionCurrency)).find(Boolean) ?? {
    price: 0,
    salePrice: null,
  };

  const stock = variants.reduce(
    (max, variant) => Math.max(max, Number(variant.inventory_quantity ?? 0)),
    0,
  );
  const madeToOrder = variants.some((variant) => variant.allow_backorder === true);
  const soldOut = stock <= 0 && !madeToOrder;

  // Photography is served through the media domain even though the store still
  // stores the bucket's bare r2.dev URLs.
  const images = (product.images ?? [])
    .map((image) => rewriteMediaHost(image.url))
    .filter(Boolean);
  const sku = metadata.source_sku ?? variants[0]?.sku ?? product.handle;
  const naming = productNameFields({
    title: product.title,
    subtitle: product.subtitle,
    sku,
    metadata,
  });

  const discount =
    prices.salePrice != null && prices.price > 0
      ? Math.floor((1 - prices.salePrice / prices.price) * 100)
      : null;

  const sizeOption = product.options?.find((option) => option.title === 'Size');
  // Size -> variant id, so "Add to bag" sends the store the exact variant the
  // buyer chose. The cart never guesses a variant from the product.
  const sizeVariants = variants.map((variant) => ({
    variantId: variant.id,
    size:
      variant.options?.find((option) => option.option_id === sizeOption?.id)?.value ??
      variant.title ??
      '',
  }));

  // Garment details live in product metadata in the order backend's shape
  // (color, fabric, embroidery, additional_notes). The page shows only fabric
  // and embroidery; pieces come from the product type.
  const rawDetails = metadata.product_details;
  const details =
    rawDetails && typeof rawDetails === 'object'
      ? {
          fabric: typeof rawDetails.fabric === 'string' ? rawDetails.fabric.trim() : '',
          embroidery:
            typeof rawDetails.embroidery === 'string' ? rawDetails.embroidery.trim() : '',
        }
      : { fabric: '', embroidery: '' };
  const productType =
    typeof product.type?.value === 'string' ? product.type.value.trim() : '';
  const videoUrl =
    typeof metadata.video_url === 'string' ? rewriteMediaHost(metadata.video_url.trim()) : '';
  const videoPosterUrl =
    typeof metadata.video_poster_url === 'string'
      ? rewriteMediaHost(metadata.video_poster_url.trim())
      : '';

  return {
    id: product.id,
    sku,
    handle: product.handle,
    title: naming.name,
    name: naming.name,
    subtitle: naming.subtitle,
    urdu: naming.urdu,
    codeBasedTitle: naming.codeBased,
    description: product.description ?? '',
    // The confirmed description line names the garment, so it can correct a stale
    // source category (the Modest hijabs are still filed as DUPATTA or KURTI there).
    category: categoryKey({
      category: metadata.source_category ?? product.type?.value ?? '',
      subtitle: naming.subtitle,
    }),
    collectionId,
    collectionHandle: collection?.handle ?? '',
    collectionName: collection?.title ?? collectionId,
    collectionDisplayName: collectionDisplayName(collectionId, collection?.title ?? collectionId),
    garmentDetails: details,
    productType,
    videoUrl: videoUrl || '',
    videoPosterUrl: videoPosterUrl || '',
    sizeChart,
    images,
    thumbnail: images[0] ?? rewriteMediaHost(product.thumbnail) ?? null,
    sizes: product.options?.find((option) => option.title === 'Size')?.values?.map((v) => v.value) ?? [],
    sizeVariants,
    price: prices.price,
    salePrice: prices.salePrice,
    onSale: discount != null,
    discount,
    stock,
    madeToOrder,
    soldOut,
    lowStock: stock > 0 && stock <= 5,
    isNewArrival: isNewArrival(metadata.source_created_at ?? product.created_at),
    status: 'published',
  };
}

/**
 * A collection's identity: its Medusa collection id, carried through the import
 * as `metadata.collection_id` (falling back to the store's own external_id, then
 * to the handle for a collection created in the admin). This is the only rule
 * that decides which collection a product belongs to.
 */
export function collectionIdOf(collection) {
  if (!collection) return '';
  return String(
    collection.metadata?.collection_id ?? collection.external_id ?? collection.handle ?? '',
  ).toUpperCase();
}

/**
 * Membership: a product belongs to a collection when the product's own Medusa
 * collection id equals the collection's id. Handles are for routing a URL only —
 * never for membership.
 */
export function belongsToCollection(product, collectionId) {
  if (!product || !collectionId) return false;
  return product.collectionId === String(collectionId).toUpperCase();
}

/**
 * The product a product URL names. Under a collection segment the product must
 * belong to that collection; under the reserved `shop` segment it resolves by
 * SKU alone.
 */
export function findProduct(products, segment, sku) {
  if (!sku) return null;
  const wanted = String(sku).toLowerCase();
  const match = products.find((product) => product.sku.toLowerCase() === wanted);
  if (!match) return null;
  if (!segment || String(segment).toLowerCase() === SHOP_SEGMENT) return match;
  return belongsToCollection(match, segment) ? match : null;
}

/** A store collection -> the shape the pages use (id stays the URL segment). */
function toCollectionView(collection, products) {
  const id = collectionIdOf(collection);
  const metadata = collection.metadata ?? {};
  const inCollection = products.filter((product) => belongsToCollection(product, id));

  return {
    id,
    // The handle is only ever used to route a URL, never to decide membership.
    handle: collection.handle ?? id.toLowerCase(),
    name: collection.title ?? collection.handle ?? id,
    href: `/${id}`,
    productCount: inCollection.length,
    onSale: inCollection.some((product) => product.onSale),
    // The banner the importer writes into collection metadata; null when absent or
    // malformed, so every surface keeps its previous fallback.
    banner: parseBannerImage(metadata.banner_image),
    // The new wide banner and phone hero photos. Today's banner_image is left untouched
    // for the collection card art; these keys let the new surfaces switch photos without changing it.
    wideBanner: parseBannerImage(metadata.banner_wide_image),
    phoneBanner: parseBannerImage(metadata.banner_phone_image),
  };
}

const PAKISTAN_COUNTRY = 'pk';

export class NoPakistanRegionError extends Error {
  constructor() {
    super(
      `No store region covers Pakistan (country ${PAKISTAN_COUNTRY.toUpperCase()}); ` +
        "fix the store's regions so one of them includes Pakistan.",
    );
    this.name = 'NoPakistanRegionError';
  }
}

/** The ISO country codes a region covers (`GET /store/regions` returns `*countries`). */
function regionCountries(region) {
  return (region?.countries ?? [])
    .map((country) => String(country?.iso_2 ?? '').toLowerCase())
    .filter(Boolean);
}

/**
 * The one region that prices the storefront, from a `GET /store/regions`
 * response. Every surface that needs a region goes through here, so no page
 * can be priced with a different region than another.
 *
 * The rule is the region that actually covers Pakistan (country `pk`). It is
 * deliberately NOT "the region whose currency is PKR": more than one region can
 * use PKR (the UK region does), and picking whichever the backend lists first
 * would price the catalog with a region that only happens to share a currency.
 *
 * With no region covering Pakistan there is no region to choose: it throws
 * `NoPakistanRegionError` rather than guessing, so a failed refresh keeps the
 * last good catalog serving instead of replacing it with a wrongly-priced one.
 */
export function storeRegion(regions = []) {
  const pakistan = (regions ?? []).find((region) =>
    regionCountries(region).includes(PAKISTAN_COUNTRY),
  );
  if (pakistan) return pakistan;
  throw new NoPakistanRegionError();
}

/** The product's original creation time (see `isNewArrival`); 0 when unknown. */
function arrivedAt(product) {
  const time = new Date(product.metadata?.source_created_at ?? product.created_at ?? 0).getTime();
  return Number.isNaN(time) ? 0 : time;
}

/**
 * Store API responses -> the catalog the pages render, newest arrival first.
 * Shared by the live store and the offline fixture, which is a captured response
 * of the same requests.
 */
export function catalogFromStore({ regions, products, collections }) {
  const region = storeRegion(regions);
  const views = [...(products ?? [])]
    .sort((a, b) => arrivedAt(b) - arrivedAt(a))
    .map((product) => toProductView(product, region.currency_code));

  // Collections come from the store's own collections and nothing else: the
  // category-metadata mirror is gone, so one membership rule serves every surface.
  const fromStore = (collections ?? [])
    .map((collection) => toCollectionView(collection, views))
    .filter((collection) => collection.id);

  return {
    products: views,
    collections: fromStore,
  };
}

/** On-sale products that can still be bought, biggest discount first. */
export function featuredSaleProducts(products, limit) {
  return products
    .filter((product) => product.onSale && !product.soldOut)
    .sort((a, b) => (b.discount ?? 0) - (a.discount ?? 0))
    .slice(0, limit);
}

async function loadStoreCatalog() {
  const answers = { readAt: Date.now() };
  const [{ regions = [] }, collectionList] = await Promise.all([
    // `limit` well above the store's region count: the regions endpoint
    // paginates at 20 by default (see storeRegion for why the whole list matters),
    // and `countries` is asked for by name because storeRegion depends on it.
    getJson('/store/regions?limit=100&fields=*countries', answers),
    // A failed collections read fails the whole load, so the last good catalog
    // keeps serving instead of being replaced by one with no collections.
    getJson(collectionsPath(), answers),
  ]);
  const region = storeRegion(regions);
  const products = [];
  const limit = 100;
  let offset = 0;
  let count = Infinity;

  // The store paginates; keep reading until every published product is in hand.
  while (offset < count) {
    const page = await getJson(
      `/store/products?region_id=${region.id}&limit=${limit}&offset=${offset}&fields=${PRODUCT_FIELDS}`,
      answers,
    );
    count = Number(page.count ?? 0);
    const batch = page.products ?? [];
    products.push(...batch);
    if (batch.length === 0) break;
    offset += batch.length;
  }

  const catalog = catalogFromStore({
    regions: [region],
    products,
    collections: collectionList.collections ?? [],
  });

  return { value: { ...catalog, status: 'ready' }, at: answers.readAt };
}

/**
 * The catalog for one render, shared between concurrent callers and held in memory for up to
 * an hour from when the shop answered. The memory copy is what keeps the database quiet when
 * the host's Data Cache is paused. It costs freshness: the refresh route cannot reach the
 * memory of every server instance, so an edit can take the full hour to show. Once a catalog
 * has loaded, an expired copy is served while a refresh runs in the background, and kept when
 * that refresh fails; only a cold start with no catalog in hand reports `unavailable`.
 */
export async function readStoreCatalog() {
  if (cache.value && Date.now() - cache.at < REUSE_SECONDS * 1000) return cache.value;
  if (!inFlight) inFlight = refreshStoreCatalog();
  return cache.value ?? inFlight;
}

async function refreshStoreCatalog() {
  try {
    cache = await loadStoreCatalog();
    return cache.value;
  } catch (error) {
    return (
      cache.value ?? {
        products: [],
        collections: [],
        status: 'unavailable',
        error: error instanceof Error ? error.message : String(error),
      }
    );
  } finally {
    inFlight = null;
  }
}
