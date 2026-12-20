/**
 * Meta conversion tracking rules shared by the browser pixel and the server
 * Conversions API.
 *
 * The pixel id and event payloads mirror the previous storefront (read from
 * its handover source and deployed bundle) so the Meta account sees the same
 * event names, product-level SKUs, PKR values and purchase event ids. Keeping
 * the payload builders here means the browser and server send identical
 * custom_data for the same order, which is what lets Meta deduplicate them.
 */

export const DEFAULT_META_PIXEL_ID = '1032616793093296';
export const META_CURRENCY = 'PKR';
export const META_PIXEL_SCRIPT_ID = 'sufiyana-meta-pixel-script';
export const META_PIXEL_SCRIPT_SRC = 'https://connect.facebook.net/en_US/fbevents.js';
export const META_GRAPH_API_VERSION = 'v23.0';

// The previous storefront stored "accepted"/"declined" here. Returning
// shoppers keep their choice across the migration; the new key name and old
// "granted"/"denied" values are read as fallbacks only.
export const MARKETING_CONSENT_KEY = 'sufiyana-marketing-consent';
export const LEGACY_MARKETING_CONSENT_KEY = 'sufiyana:marketing-consent';
export const MARKETING_CONSENT_COOKIE = 'sufiyana-marketing-consent';
export const MARKETING_CONSENT_CHANGE_EVENT = 'sufiyana:marketing-consent-change';
export const PURCHASE_STORAGE_PREFIX = 'sufiyana-meta-purchase:';

export function normalizeConsent(value) {
  const raw = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (raw === 'accepted' || raw === 'granted') return 'accepted';
  if (raw === 'declined' || raw === 'denied') return 'declined';
  return 'unknown';
}

export function normalizeCurrency(currency) {
  const code = typeof currency === 'string' ? currency.trim().toUpperCase() : '';
  return code || META_CURRENCY;
}

function normalizedQuantity(quantity) {
  return Number.isFinite(quantity) && quantity > 0 ? Math.max(1, Math.floor(quantity)) : 1;
}

function normalizedPrice(unitPrice) {
  return Number.isFinite(unitPrice) && unitPrice >= 0 ? unitPrice : 0;
}

/**
 * The price Meta should value an item at. A sale price counts only when it is
 * positive and lower than the regular price; otherwise the regular price wins.
 */
export function effectiveUnitPrice(price, salePrice) {
  const regular = normalizedPrice(price);
  const sale = normalizedPrice(salePrice);
  return sale > 0 && sale < regular ? sale : regular;
}

/**
 * Cart and order line items carry only the variant SKU (for example
 * ST-SC26-051-M). Meta's catalogue events use the product-level SKU
 * (ST-SC26-051), so strip the trailing size from the variant title. An
 * explicit product SKU, when the store supplies one, takes precedence.
 */
export function productLevelSku({ productSku, variantSku, variantTitle } = {}) {
  const explicit = typeof productSku === 'string' ? productSku.trim() : '';
  if (explicit) return explicit;

  const variant = typeof variantSku === 'string' ? variantSku.trim() : '';
  if (!variant) return '';

  const title = typeof variantTitle === 'string' ? variantTitle.trim() : '';
  if (title) {
    const token = title.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (token && variant.toUpperCase().endsWith(`-${token}`)) {
      return variant.slice(0, variant.length - token.length - 1);
    }
  }

  return variant;
}

function productContents(items) {
  return items.map((item) => ({
    id: item.sku,
    quantity: normalizedQuantity(item.quantity),
    item_price: normalizedPrice(item.unitPrice),
  }));
}

export function viewContentPayload(product = {}, { currency = META_CURRENCY } = {}) {
  return {
    content_ids: [product.sku],
    content_type: 'product',
    ...(product.name ? { content_name: product.name } : {}),
    ...(product.category ? { content_category: product.category } : {}),
    value: normalizedPrice(product.unitPrice),
    currency: normalizeCurrency(currency),
  };
}

export function addToCartPayload(product = {}, { currency = META_CURRENCY } = {}) {
  const quantity = normalizedQuantity(product.quantity);
  return {
    content_ids: [product.sku],
    content_type: 'product',
    contents: productContents([{ ...product, quantity }]),
    ...(product.name ? { content_name: product.name } : {}),
    ...(product.category ? { content_category: product.category } : {}),
    value: normalizedPrice(product.unitPrice) * quantity,
    currency: normalizeCurrency(currency),
  };
}

export function initiateCheckoutPayload(items = [], { currency = META_CURRENCY } = {}) {
  if (!Array.isArray(items) || items.length === 0) return null;

  return {
    content_ids: items.map((item) => item.sku),
    content_type: 'product',
    contents: productContents(items),
    num_items: items.reduce((total, item) => total + normalizedQuantity(item.quantity), 0),
    value: items.reduce(
      (total, item) => total + normalizedPrice(item.unitPrice) * normalizedQuantity(item.quantity),
      0,
    ),
    currency: normalizeCurrency(currency),
  };
}

export function contactPayload(placement) {
  if (typeof placement !== 'string' || !placement.trim()) return null;
  return { content_name: placement.trim() };
}

export function purchaseEventId(orderId) {
  return orderId ? `order-${orderId}` : null;
}

export function purchaseStorageKey(orderId) {
  return orderId ? `${PURCHASE_STORAGE_PREFIX}${orderId}` : null;
}

export function purchasePayload({ orderId, items = [], value, currency = META_CURRENCY } = {}) {
  if (!orderId || !Array.isArray(items) || items.length === 0) return null;

  return {
    content_ids: items.map((item) => item.sku),
    content_type: 'product',
    contents: productContents(items),
    num_items: items.reduce((total, item) => total + normalizedQuantity(item.quantity), 0),
    value: normalizedPrice(value),
    currency: normalizeCurrency(currency),
  };
}

/**
 * Medusa payment statuses collapse into the three states the previous
 * storefront used. "authorized" stays pending so a manual order counts when
 * placed while a card payment is not counted until captured.
 */
export function normalizePaymentStatus(status) {
  const raw = typeof status === 'string' ? status.trim().toLowerCase() : '';
  if (['paid', 'captured', 'partially_captured', 'succeeded', 'completed'].includes(raw)) {
    return 'paid';
  }
  if (
    ['failed', 'canceled', 'cancelled', 'error', 'declined', 'refunded', 'partially_refunded'].includes(
      raw,
    )
  ) {
    return 'failed';
  }
  return 'pending';
}

/**
 * Count cash-on-delivery and bank-transfer orders when placed (their payment
 * stays pending until collected), and count other methods only once paid.
 */
export function isPurchaseEventEligible(paymentMethod, paymentStatus) {
  const method = typeof paymentMethod === 'string' ? paymentMethod.trim().toLowerCase() : '';
  const status = normalizePaymentStatus(paymentStatus);
  if (status === 'paid') return true;
  if (status !== 'pending') return false;
  return method === 'cod' || method === 'bank_transfer';
}
