/**
 * Order placement, as one testable step.
 *
 * The page's Server Action reads the cart cookie and the store's lists, then
 * hands them here. Everything below is a decision about values already read
 * from the store: no price is calculated, no lane is assumed, and completion is
 * refused with a readable sentence when the store has no answer.
 *
 * The client is injected (`createStoreClient()` in production, a mock in tests)
 * so the whole successful Pakistan bank-transfer path and the blocked UK
 * no-price path can be tested without a backend.
 */

import { CHECKOUT_MESSAGES, checkoutBlockers, shippingOptionView } from './lanes.js';

function failure(code, message) {
  return { ok: false, code, message };
}

/** A readable sentence for any thrown store/network error. */
export function storeErrorMessage(error) {
  if (error && typeof error.message === 'string' && error.message.trim()) {
    return error.message.trim();
  }
  return CHECKOUT_MESSAGES.storeError;
}

/**
 * Save the contact email and delivery address onto the cart.
 *
 * The store's update-cart workflow replaces the shipping address with just the
 * country code when the cart moves to a region that covers a single country, so
 * the region change and the address must be two updates: moving the cart first
 * lets the address write land on a cart already in that region. One combined
 * update left the cart holding only `{ country_code }`, which the checkout then
 * showed as a cleared address and a reset form.
 */
export async function saveAddressFlow({ client, cartId, regionId, email, address } = {}) {
  if (!client) throw new Error('saveAddressFlow needs a store client');

  const cart = await client.getCart(cartId);
  if (cart?.region_id && cart.region_id !== regionId) {
    await client.updateCart(cartId, { region_id: regionId });
  }

  return client.updateCart(cartId, {
    region_id: regionId,
    email,
    shipping_address: address,
    billing_address: address,
  });
}

/**
 * Place the order.
 *
 * Returns `{ ok: true, order }` only when the store answered `type: "order"`.
 * Every other outcome is `{ ok: false, code, message }` — a `type: "cart"`
 * response, an unpriced delivery lane, a payment method the region does not
 * have, or any request error.
 */
export async function placeOrderFlow({
  client,
  cartId,
  paymentProviderId,
  paymentMethods = null,
  cart: preloadedCart = null,
} = {}) {
  if (!client) throw new Error('placeOrderFlow needs a store client');

  try {
    const cart = preloadedCart ?? (cartId ? await client.getCart(cartId) : null);
    if (!cart?.id) return failure('cart_missing', CHECKOUT_MESSAGES.cartEmpty);

    const options = (await client.listShippingOptions(cart.id)).map(shippingOptionView);
    const selectedOptionId = cart.shipping_methods?.[0]?.shipping_option_id ?? null;
    const shippingOption = options.find((option) => option.id === selectedOptionId) ?? null;

    const methods =
      paymentMethods ?? (await client.listPaymentMethods(cart.region_id));
    const paymentMethod =
      (methods ?? []).find((method) => method.provider_id === paymentProviderId) ?? null;

    const blockers = checkoutBlockers({ cart, shippingOption, paymentMethod });
    if (blockers.length > 0) {
      return failure(blockers[0].code, blockers[0].message);
    }

    const collection = await client.createPaymentCollection(cart.id);
    const payment = await client.createPaymentSession(collection.id, paymentProviderId);

    const completion = await client.completeCart(cart.id);

    if (completion?.type === 'order' && completion.order?.id) {
      // The session's public data carries the shop's own instructions (bank details,
      // amount, WhatsApp hand-off), which the confirmation page shows.
      return { ok: true, order: completion.order, paymentSession: payment?.session ?? null };
    }

    // Medusa returns the cart plus an error for payment failures, and throws for
    // the rest. Either way this is not an order: say so, with the store's words.
    const message =
      completion?.error?.message ??
      (completion?.type === 'cart'
        ? 'We could not place your order. Nothing has been charged — please review the details and try again.'
        : 'We could not place your order. Nothing has been charged — please try again.');

    return failure('complete_failed', message);
  } catch (error) {
    const code = error?.name === 'StoreApiError' && error.code ? error.code : 'store_error';
    return failure(code, storeErrorMessage(error));
  }
}
