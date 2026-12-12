import { cache } from 'react';
import fixturePayload from '@/data/fixtures/catalog.json';
import reviewsFixture from '@/data/fixtures/reviews.json';
import { readStoreCatalog, storeConfigured } from '@/lib/store';

/**
 * Catalog read layer for the storefront.
 *
 * Source of truth: the read-only Medusa store API (`lib/store.js`), which returns
 * published products only and PKR prices resolved through the Pakistan region.
 *
 * When no store connection is configured (local work without the backend, the
 * offline sample) the same view models are built from
 * `data/fixtures/catalog.json`, which is stored in the shape
 * `migration/import/lib/transform.mjs` emits. That fixture is never used as a
 * fallback for a configured-but-unreachable store: an outage must not put sample
 * products on a live storefront.
 *
 * Money rules: PKR only, amounts are major units, sale prices come from the
 * store's sale price list.
 */

export const CURRENCY = 'pkr';

const MEDIA_BASE = (process.env.NEXT_PUBLIC_MEDIA_BASE_URL ?? '').replace(/\/+$/, '');

/** Resolve a fixture `source_path` to a usable URL (repo-local or CDN base). */
export function mediaUrl(sourcePath) {
  if (!sourcePath) return null;
  if (/^https?:\/\//i.test(sourcePath)) return sourcePath;
  const path = sourcePath.startsWith('/') ? sourcePath : `/${sourcePath}`;
  return `${MEDIA_BASE}${path}`;
}

export function formatPkr(amount) {
  const value = Number(amount) || 0;
  return `PKR ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)}`;
}

/** Hero sale slide style: "Rs. 13,500". */
export function formatRs(amount) {
  const value = Number(amount) || 0;
  return `Rs. ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)}`;
}

export function discountPercent(price, salePrice) {
  if (!price || salePrice == null || salePrice >= price) return null;
  return Math.floor((1 - salePrice / price) * 100);
}

/* -------------------------------------------------------------------------- */
/* Offline fixture source                                                      */
/* -------------------------------------------------------------------------- */

function pkrAmount(entries) {
  const match = (entries ?? []).find((entry) => entry.currency_code === CURRENCY);
  return match ? Number(match.amount) : null;
}

function fixtureProduct(product, { salePrices, stockPools, categoriesByHandle }) {
  const metadata = product.metadata ?? {};
  const variants = product.variants ?? [];
  const collectionHandle = product.category_handles?.[0] ?? '';
  const category = categoriesByHandle.get(collectionHandle);

  const price = Number(metadata.price_source_pkr) || pkrAmount(variants[0]?.prices) || 0;
  const variantSale = variants.map((variant) => salePrices.get(variant.sku)).find((v) => v != null);
  const salePrice =
    Number(metadata.sale_price_source_pkr) || (variantSale != null ? Number(variantSale) : null);

  const inventoryKey = variants[0]?.inventory_item_key ?? metadata.inventory_item_key;
  const stock = stockPools.has(inventoryKey)
    ? stockPools.get(inventoryKey)
    : Number(metadata.stock_total_source) || 0;

  const madeToOrder =
    Boolean(metadata.orderable_after_sold_out) ||
    variants.some((variant) => variant.allow_backorder === true);

  const images = (product.images ?? []).map((image) => mediaUrl(image?.source_path)).filter(Boolean);
  const sku = metadata.source_sku ?? product.handle;
  const discount = discountPercent(price, salePrice);

  return {
    id: product.external_id,
    sku,
    handle: product.handle,
    title: sku,
    fullTitle: product.title,
    description: product.description ?? '',
    category: metadata.source_category ?? product.type_value ?? '',
    collectionId: category?.external_id ?? collectionHandle.toUpperCase(),
    collectionHandle,
    collectionName: metadata.collection_name ?? category?.name ?? collectionHandle,
    images,
    thumbnail: images[0] ?? null,
    sizes: product.options?.find((option) => option.title === 'Size')?.values ?? [],
    price,
    salePrice,
    onSale: discount != null,
    discount,
    stock,
    madeToOrder,
    soldOut: stock <= 0 && !madeToOrder,
    lowStock: stock > 0 && stock <= 5,
    status: product.status,
    rating: Number(metadata.rating_source) || 0,
    reviewCount: Number(metadata.review_count_source) || 0,
    details: metadata.product_details ?? null,
  };
}

function readFixtureCatalog() {
  const salePrices = new Map();
  for (const list of fixturePayload.price_lists ?? []) {
    if (list.type !== 'sale' || list.status !== 'active') continue;
    for (const price of list.prices ?? []) {
      if (price.currency_code !== CURRENCY) continue;
      salePrices.set(price.variant_sku, Number(price.amount));
    }
  }

  const stockPools = new Map(
    (fixturePayload.inventory_items ?? []).map((item) => [item.key, Number(item.stocked_quantity) || 0]),
  );
  const categoriesByHandle = new Map(
    (fixturePayload.categories ?? []).map((category) => [category.handle, category]),
  );

  const products = (fixturePayload.products ?? [])
    .filter((product) => product.status === 'published')
    .map((product) => fixtureProduct(product, { salePrices, stockPools, categoriesByHandle }));

  const categories = (fixturePayload.categories ?? [])
    .map((category) => {
      const inCollection = products.filter(
        (product) => product.collectionHandle === category.handle,
      );
      return {
        handle: category.handle,
        id: category.external_id,
        name: category.name,
        href: `/${category.external_id}`,
        productCount: inCollection.length,
        onSale: inCollection.some((product) => product.onSale),
      };
    })
    .filter((category) => category.productCount > 0);

  return { products, categories, status: 'fixture' };
}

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
  if (!storeConfigured) return readFixtureCatalog();
  const catalog = await readStoreCatalog();
  return { products: catalog.products, categories: catalog.categories, status: catalog.status };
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
  if (!sku) return null;
  const products = await getAllProducts();
  const match = products.find(
    (product) => product.sku.toLowerCase() === String(sku).toLowerCase(),
  );
  if (!match) return null;
  if (
    collectionId &&
    String(match.collectionId).toUpperCase() !== String(collectionId).toUpperCase()
  ) {
    return null;
  }
  return match;
}

export async function getCollection(collectionId) {
  if (!collectionId) return null;
  const wanted = String(collectionId).toUpperCase();
  const products = await getProductsByCollection(wanted);
  if (products.length === 0) return null;
  return {
    id: wanted,
    handle: products[0].collectionHandle,
    name: products[0].collectionName || wanted,
    products,
    onSale: products.some((product) => product.onSale),
  };
}

export async function getCollections() {
  const { categories } = await getCatalog();
  return categories;
}

/** Products with an active sale price, biggest discount first (home "Featured"). */
export async function getFeaturedSaleProducts(limit = 8) {
  const products = await getAllProducts();
  return products
    .filter((product) => product.onSale)
    .sort((a, b) => (b.discount ?? 0) - (a.discount ?? 0))
    .slice(0, limit);
}

/** Newest arrivals: the store returns products newest-first. */
export async function getNewArrivals(limit = 24) {
  const products = await getAllProducts();
  return products.slice(0, limit);
}

/**
 * Customer reviews.
 *
 * The store holds no review text, and the review service the previous site used
 * is not part of this port. Sample reviews are therefore only available while
 * the page runs on the offline fixture; connected to the store the section
 * renders its empty state rather than showing invented testimonials.
 */
export async function getLatestReviews(limit = 8) {
  if (!usingFixtureCatalog()) return [];
  const products = await getAllProducts();
  return (reviewsFixture.reviews ?? [])
    .map((review) => {
      const product = products.find((entry) => entry.sku === review.product_sku);
      if (!product) return null;
      return {
        ...review,
        productSku: product.sku,
        image: product.thumbnail,
        href: `/${product.collectionId}/${product.sku}`,
      };
    })
    .filter(Boolean)
    .slice(0, limit);
}

export async function getReviewsForSku(sku) {
  if (!usingFixtureCatalog()) return [];
  return (reviewsFixture.reviews ?? []).filter((review) => review.product_sku === sku);
}
