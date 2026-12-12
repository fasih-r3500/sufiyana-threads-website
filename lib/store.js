import { collectionDisplayName, isNewArrival } from './display.js';
import { rewriteMediaHost } from './media.js';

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
 * How long a store response may be reused. Matches the pages' `revalidate = 60`
 * so a CDN can hold the HTML for a minute and show new stock a minute later.
 */
const REVALIDATE_SECONDS = 60;
const CATALOG_TTL_MS = REVALIDATE_SECONDS * 1000;

const PRODUCT_FIELDS = [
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

async function getJson(path) {
  let lastError = null;

  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(`${BACKEND_URL}${path}`, {
        headers: { 'x-publishable-api-key': PUBLISHABLE_KEY },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        // Data Cache for a minute: this is what lets the pages be prerendered and
        // revalidated instead of rendered on every request. A store outage still
        // serves the last good catalog (see readStoreCatalog).
        next: { revalidate: REVALIDATE_SECONDS },
      });

      if (!response.ok) {
        throw new Error(`Store API responded ${response.status}`);
      }

      return await response.json();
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
  const category = product.categories?.[0];
  // Real Medusa collections are the source of truth now; the product category
  // (which used to mirror them) is only a fallback for older payloads.
  const collection = product.collection ?? null;
  const collectionId = String(
    collection?.metadata?.collection_id ??
      collection?.external_id ??
      category?.metadata?.collection_id ??
      metadata.collection_id ??
      '',
  ).toUpperCase();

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

  const discount =
    prices.salePrice != null && prices.price > 0
      ? Math.floor((1 - prices.salePrice / prices.price) * 100)
      : null;

  return {
    id: product.id,
    sku,
    handle: product.handle,
    title: sku,
    fullTitle: product.title,
    description: product.description ?? '',
    category: metadata.source_category ?? product.type?.value ?? '',
    collectionId,
    collectionHandle: collection?.handle ?? category?.handle ?? '',
    collectionName: collection?.title ?? metadata.collection_name ?? category?.name ?? collectionId,
    collectionDisplayName: collectionDisplayName(
      collectionId,
      metadata.collection_name ?? category?.name ?? collectionId,
    ),
    images,
    thumbnail: images[0] ?? rewriteMediaHost(product.thumbnail) ?? null,
    sizes: product.options?.find((option) => option.title === 'Size')?.values?.map((v) => v.value) ?? [],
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

/** A store collection -> the shape the pages use (id stays the URL segment). */
function toCollectionView(collection, products) {
  const id = String(
    collection.metadata?.collection_id ?? collection.external_id ?? collection.handle ?? '',
  ).toUpperCase();
  const inCollection = products.filter(
    (product) =>
      product.collectionId === id ||
      (collection.handle && product.collectionHandle === collection.handle),
  );

  return {
    id,
    handle: collection.handle ?? id.toLowerCase(),
    name: collection.title ?? collection.handle ?? id,
    href: `/${id}`,
    productCount: inCollection.length,
    onSale: inCollection.some((product) => product.onSale),
  };
}

function buildCollections(products) {
  const byHandle = new Map();

  for (const product of products) {
    const key = product.collectionHandle || product.collectionId.toLowerCase();
    const entry = byHandle.get(key) ?? {
      handle: key,
      id: product.collectionId,
      name: product.collectionName,
      href: `/${product.collectionId}`,
      productCount: 0,
      onSale: false,
    };
    entry.productCount += 1;
    entry.onSale = entry.onSale || product.onSale;
    byHandle.set(key, entry);
  }

  return [...byHandle.values()];
}

/** The PKR region from a `GET /store/regions` response. */
function pkrRegion(regions = []) {
  const region = regions.find((entry) => entry.currency_code === 'pkr');
  if (!region) throw new Error('No PKR region is configured in the store');
  return region;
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
  const region = pkrRegion(regions);
  const views = [...(products ?? [])]
    .sort((a, b) => arrivedAt(b) - arrivedAt(a))
    .map((product) => toProductView(product, region.currency_code));

  // Real collections when the store has them; category-derived groups otherwise,
  // so a store without collections still renders (and a missing handle never
  // breaks a page).
  const fromStore = (collections ?? [])
    .map((collection) => toCollectionView(collection, views))
    .filter((collection) => collection.id);

  return {
    products: views,
    categories: buildCollections(views),
    collections: fromStore.length > 0 ? fromStore : buildCollections(views),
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
  const [{ regions = [] }, collectionList] = await Promise.all([
    getJson('/store/regions'),
    // Real collections; a store without them just yields an empty list and the
    // catalog falls back to the category-derived groups.
    getJson('/store/collections?limit=100').catch(() => ({ collections: [] })),
  ]);
  const region = pkrRegion(regions);
  const products = [];
  const limit = 100;
  let offset = 0;
  let count = Infinity;

  // The store paginates; keep reading until every published product is in hand.
  while (offset < count) {
    const page = await getJson(
      `/store/products?region_id=${region.id}&limit=${limit}&offset=${offset}&fields=${PRODUCT_FIELDS}`,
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

  return { ...catalog, status: 'ready' };
}

/**
 * One collection's products straight from the store: `GET /store/collections`
 * tells us the collection (and its handle), then the grid is
 * `GET /store/products?collection_id=<id>`. Returns null when the store has no
 * such collection so the caller can fall back to the loaded catalog.
 */
export async function readCollectionCatalog(idParam) {
  if (!BACKEND_URL || !PUBLISHABLE_KEY) return null;
  const wanted = String(idParam ?? '').toUpperCase();
  if (!wanted) return null;

  const [{ regions = [] }, collectionList] = await Promise.all([
    getJson('/store/regions'),
    getJson('/store/collections?limit=100'),
  ]);
  const region = pkrRegion(regions);

  const match = (collectionList.collections ?? []).find((collection) => {
    const external = String(
      collection.metadata?.collection_id ?? collection.external_id ?? collection.handle ?? '',
    ).toUpperCase();
    return external === wanted || String(collection.handle ?? '').toUpperCase() === wanted;
  });
  if (!match) return null;

  const products = [];
  const limit = 100;
  let offset = 0;
  let count = Infinity;

  while (offset < count) {
    const page = await getJson(
      `/store/products?collection_id=${match.id}&region_id=${region.id}&limit=${limit}&offset=${offset}&fields=${PRODUCT_FIELDS}`,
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
    collections: [match],
  });

  return {
    id: wanted,
    handle: match.handle ?? wanted.toLowerCase(),
    name: catalog.collections[0]?.name ?? match.title ?? wanted,
    products: catalog.products,
    onSale: catalog.products.some((product) => product.onSale),
    status: 'ready',
  };
}

/**
 * The catalog for one render. Cached briefly in-process so navigation does not
 * re-hit a sleeping machine, and shared between concurrent callers. Once a
 * catalog has loaded, an expired copy is served while a refresh runs in the
 * background, and kept when that refresh fails; only a cold start with no
 * catalog in hand reports `unavailable`.
 */
export async function readStoreCatalog() {
  if (cache.value && Date.now() - cache.at < CATALOG_TTL_MS) return cache.value;
  if (!inFlight) inFlight = refreshStoreCatalog();
  return cache.value ?? inFlight;
}

async function refreshStoreCatalog() {
  try {
    const value = await loadStoreCatalog();
    cache = { at: Date.now(), value };
    return value;
  } catch (error) {
    return (
      cache.value ?? {
        products: [],
        categories: [],
        collections: [],
        status: 'unavailable',
        error: error instanceof Error ? error.message : String(error),
      }
    );
  } finally {
    inFlight = null;
  }
}
