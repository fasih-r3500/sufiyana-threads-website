/**
 * Server-side Medusa store API client for the shopping flow.
 *
 * This is the only module that talks to the store for carts, delivery options,
 * payment methods and orders. It lives on the server: the publishable key is
 * read from the environment and never reaches the browser bundle (no
 * `NEXT_PUBLIC_` prefix), and every call is made from a Server Action or a
 * Server Component.
 *
 * Rules:
 *   * Every amount is the store's. Nothing here computes a price.
 *   * Fresh reads: carts and checkout state are `no-store`; a stale cart must
 *     never be shown as the one the buyer is looking at.
 *   * A failure is a `StoreApiError` with a message a buyer can read. The
 *     checkout shows it; it never reports a success the store did not return.
 *
 * The machine behind the API auto-suspends when idle, so the first request
 * after a quiet spell can take tens of seconds: the timeout is generous and 5xx
 * responses are translated into one plain sentence instead of an internal
 * message.
 */

const BACKEND_URL = (process.env.MEDUSA_BACKEND_URL ?? '').replace(/\/+$/, '');
const PUBLISHABLE_KEY = process.env.MEDUSA_PUBLISHABLE_KEY ?? '';

const REQUEST_TIMEOUT_MS = 45_000;

// Vercel preview deployments (the staging branch and pull-request previews) may
// read the live catalog through lib/store.js, but they must never create carts or
// orders in the live shop. Disabling this client on preview refuses every cart,
// checkout and order request before a fetch is made.
const PREVIEW_DEPLOYMENT = process.env.VERCEL_ENV === 'preview';

/** True when the store connection is configured and cart/order writes are allowed. */
export const storeApiConfigured = Boolean(BACKEND_URL && PUBLISHABLE_KEY) && !PREVIEW_DEPLOYMENT;

export class StoreApiError extends Error {
  constructor(message, { status = 0, code = null, cause = null } = {}) {
    super(message);
    this.name = 'StoreApiError';
    this.status = status;
    this.code = code;
    this.cause = cause;
  }
}

function friendlyMessage(status, payload) {
  if (status >= 500) {
    return 'The shop is briefly unavailable. Please try again in a moment.';
  }
  const message = payload?.message ?? payload?.error?.message ?? payload?.error ?? null;
  if (typeof message === 'string' && message.trim()) return message.trim();
  return `The shop could not complete that request (${status}).`;
}

async function request(path, { method = 'GET', body = null, timeout = REQUEST_TIMEOUT_MS } = {}) {
  if (!storeApiConfigured) {
    throw new StoreApiError(
      'The shop is not connected right now. Please try again in a moment, or message us on WhatsApp.',
      { code: 'not_configured' },
    );
  }

  const headers = { 'x-publishable-api-key': PUBLISHABLE_KEY };
  if (body !== null) headers['content-type'] = 'application/json';

  let response;
  try {
    response = await fetch(`${BACKEND_URL}${path}`, {
      method,
      headers,
      body: body === null ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
      cache: 'no-store',
    });
  } catch (error) {
    throw new StoreApiError(
      'We could not reach the shop just now. Please try again in a moment.',
      { code: 'network', cause: error },
    );
  }

  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    throw new StoreApiError(friendlyMessage(response.status, payload), {
      status: response.status,
      // Prefer the shop's own code (for example open_order_cap) over the HTTP
      // error type so the checkout can recognise a refusal.
      code: payload?.code ?? payload?.error?.code ?? payload?.type ?? null,
    });
  }

  return payload ?? {};
}

function encodeFields(fields) {
  return encodeURIComponent(fields.join(','));
}

/** The cart fields the storefront renders — the store still returns every amount. */
const CART_FIELDS = [
  'id',
  'currency_code',
  'email',
  'region_id',
  'completed_at',
  'item_total',
  'shipping_total',
  'tax_total',
  'discount_total',
  'total',
  'items.id',
  'items.title',
  'items.product_title',
  'items.product_subtitle',
  'items.product_handle',
  'items.variant_title',
  'items.variant_sku',
  'items.variant.title',
  'items.variant.sku',
  'items.thumbnail',
  'items.quantity',
  'items.unit_price',
  'items.total',
  'shipping_methods.id',
  'shipping_methods.name',
  'shipping_methods.amount',
  'shipping_methods.shipping_option_id',
  'shipping_address.first_name',
  'shipping_address.last_name',
  'shipping_address.company',
  'shipping_address.address_1',
  'shipping_address.address_2',
  'shipping_address.city',
  'shipping_address.province',
  'shipping_address.postal_code',
  'shipping_address.country_code',
  'shipping_address.phone',
  'billing_address.first_name',
  'billing_address.last_name',
  'billing_address.company',
  'billing_address.address_1',
  'billing_address.address_2',
  'billing_address.city',
  'billing_address.province',
  'billing_address.postal_code',
  'billing_address.country_code',
  'billing_address.phone',
  'region.id',
  'region.name',
  'region.currency_code',
  'region.countries.iso_2',
  'region.countries.name',
  'region.countries.display_name',
  'payment_collection.id',
  'payment_collection.payment_sessions.provider_id',
  'payment_collection.payment_sessions.status',
];

const ORDER_FIELDS = [
  'id',
  'display_id',
  'custom_display_id',
  'status',
  'payment_status',
  'email',
  'region_id',
  'currency_code',
  'created_at',
  'item_total',
  'shipping_total',
  'tax_total',
  'discount_total',
  'total',
  'items.id',
  'items.title',
  'items.product_title',
  'items.product_subtitle',
  'items.variant_title',
  'items.variant_sku',
  'items.variant.title',
  'items.variant.sku',
  'items.thumbnail',
  'items.quantity',
  'items.unit_price',
  'items.total',
  'shipping_methods.name',
  'shipping_methods.amount',
  'shipping_address.first_name',
  'shipping_address.last_name',
  'shipping_address.address_1',
  'shipping_address.address_2',
  'shipping_address.city',
  'shipping_address.province',
  'shipping_address.postal_code',
  'shipping_address.country_code',
  'shipping_address.phone',
  'payment_collections.id',
  'payment_collections.payment_sessions.provider_id',
  'payment_collections.payment_sessions.status',
];

/**
 * The store client. Returned as a plain object so a test can pass a mock with
 * the same methods to the orchestration in `lib/checkout/flow.js`.
 */
export function createStoreClient() {
  return {
    async listRegions() {
      const payload = await request('/store/regions?limit=100');
      return payload.regions ?? [];
    },

    async getCart(cartId) {
      if (!cartId) return null;
      try {
        const payload = await request(
          `/store/carts/${encodeURIComponent(cartId)}?fields=${encodeFields(CART_FIELDS)}`,
        );
        return payload.cart ?? null;
      } catch (error) {
        if (error instanceof StoreApiError && error.status === 404) return null;
        throw error;
      }
    },

    async createCart({ regionId }) {
      const payload = await request('/store/carts', {
        method: 'POST',
        body: { region_id: regionId },
      });
      return payload.cart ?? null;
    },

    async addLineItem(cartId, variantId, quantity) {
      const payload = await request(`/store/carts/${encodeURIComponent(cartId)}/line-items`, {
        method: 'POST',
        body: { variant_id: variantId, quantity },
      });
      return payload.cart ?? null;
    },

    async updateLineItem(cartId, lineId, quantity) {
      const payload = await request(
        `/store/carts/${encodeURIComponent(cartId)}/line-items/${encodeURIComponent(lineId)}`,
        { method: 'POST', body: { quantity } },
      );
      return payload.cart ?? null;
    },

    async removeLineItem(cartId, lineId) {
      const payload = await request(
        `/store/carts/${encodeURIComponent(cartId)}/line-items/${encodeURIComponent(lineId)}`,
        { method: 'DELETE' },
      );
      return payload.cart ?? null;
    },

    async updateCart(cartId, patch) {
      const payload = await request(`/store/carts/${encodeURIComponent(cartId)}`, {
        method: 'POST',
        body: patch,
      });
      return payload.cart ?? null;
    },

    async listShippingOptions(cartId) {
      const payload = await request(
        `/store/shipping-options?cart_id=${encodeURIComponent(cartId)}`,
      );
      return payload.shipping_options ?? [];
    },

    async addShippingMethod(cartId, optionId) {
      const payload = await request(
        `/store/carts/${encodeURIComponent(cartId)}/shipping-methods`,
        { method: 'POST', body: { option_id: optionId } },
      );
      return payload.cart ?? null;
    },

    async listPaymentMethods(regionId) {
      const query = regionId ? `?region_id=${encodeURIComponent(regionId)}` : '';
      const payload = await request(`/store/payment-methods${query}`);
      return payload.payment_methods ?? [];
    },

    async createPaymentCollection(cartId) {
      const payload = await request('/store/payment-collections', {
        method: 'POST',
        body: { cart_id: cartId },
      });
      const collection = payload.payment_collection ?? null;
      if (!collection?.id) {
        throw new StoreApiError('The shop could not start a payment for this order.');
      }
      return collection;
    },

    async createPaymentSession(collectionId, providerId) {
      const payload = await request(
        `/store/payment-collections/${encodeURIComponent(collectionId)}/payment-sessions`,
        { method: 'POST', body: { provider_id: providerId } },
      );
      const collection = payload.payment_collection ?? null;
      const session =
        (collection?.payment_sessions ?? []).find(
          (entry) => entry.provider_id === providerId,
        ) ??
        (collection?.payment_sessions ?? [])[0] ??
        null;
      return { collection, session };
    },

    async completeCart(cartId) {
      return request(`/store/carts/${encodeURIComponent(cartId)}/complete`, { method: 'POST' });
    },

    async getOrder(orderId) {
      if (!orderId) return null;
      try {
        const payload = await request(
          `/store/orders/${encodeURIComponent(orderId)}?fields=${encodeFields(ORDER_FIELDS)}`,
        );
        return payload.order ?? null;
      } catch (error) {
        if (error instanceof StoreApiError && error.status === 404) return null;
        throw error;
      }
    },
  };
}
