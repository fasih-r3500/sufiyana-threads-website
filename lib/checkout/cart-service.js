/**
 * Server-side shopping operations.
 *
 * Pages call the `read*` functions, Server Actions call the mutating ones. The
 * store client is created per call, so nothing here is cached across buyers and
 * every cart read is fresh.
 *
 * Cart ids come from an HttpOnly cookie (see `session.js`). A cart the store no
 * longer has (expired, completed, deleted) is treated as empty and a new one is
 * created on the next add — never silently reused.
 */

import { revalidatePath } from 'next/cache';
import { createStoreClient, storeApiConfigured } from './store-client';
import { cartView } from './cart-view';
import { defaultRegion, regionForCountry, checkoutCountries } from './regions';
import { validateCheckoutAddress, validateCheckoutContact, countryRule } from './address';
import { CHECKOUT_MESSAGES, paymentChoices, shippingOptionView } from './lanes';
import { placeOrderFlow, saveAddressFlow, storeErrorMessage } from './flow';
import { orderMetaEligibility, orderPaymentMethod, orderView } from './order-view';
import { scheduleMetaPurchaseConversion } from '../meta/server.js';
import { SITE_URL } from '../site.js';
import {
  clearCartId,
  readCartId,
  readOrderId,
  readOrderInstructions,
  writeCartId,
  writeOrderId,
  writeOrderInstructions,
} from './session';

const MAX_QUANTITY = 10;

function revalidateShopping() {
  revalidatePath('/cart');
  revalidatePath('/checkout');
}

function failure(error, extra = {}) {
  const code = error?.name === 'StoreApiError' && error.code ? error.code : null;
  return { ok: false, error: storeErrorMessage(error), ...(code ? { code } : {}), ...extra };
}

function clampQuantity(value) {
  const quantity = Math.trunc(Number(value));
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(Math.max(quantity, 1), MAX_QUANTITY);
}

/* -------------------------------------------------------------------------- */
/* Reads                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * The cart behind the cookie.
 *
 *   status 'unconfigured' — no store connection configured
 *   status 'empty'        — no cart cookie, or the cart is gone
 *   status 'ready'        — `cart` + `view`
 *   status 'error'        — `message`
 */
export async function readCartState() {
  if (!storeApiConfigured) return { status: 'unconfigured', cart: null, view: null };

  const cartId = await readCartId();
  if (!cartId) return { status: 'empty', cart: null, view: null };

  const client = createStoreClient();
  try {
    const cart = await client.getCart(cartId);
    if (!cart || cart.completed_at) return { status: 'empty', cart: null, view: null };
    return { status: 'ready', cart, view: cartView(cart) };
  } catch (error) {
    return { status: 'error', cart: null, view: null, message: storeErrorMessage(error) };
  }
}

/** The drawer's payload; never throws. */
export async function readDrawerState() {
  const state = await readCartState();
  if (state.status === 'ready') return { ok: true, cart: state.view };
  if (state.status === 'empty') return { ok: true, cart: null };
  if (state.status === 'unconfigured') {
    return { ok: false, error: 'The shop is not connected right now.', cart: null };
  }
  return { ok: false, error: state.message, cart: null };
}

/**
 * Everything the checkout page renders. Address first; delivery options only
 * once the store has an address to match them against; payment methods only for
 * a delivery option the store actually priced.
 */
export async function readCheckoutState() {
  const state = await readCartState();
  if (state.status !== 'ready') return state;

  const client = createStoreClient();
  const { cart, view } = state;

  let regions = [];
  let regionError = null;
  try {
    regions = await client.listRegions();
  } catch (error) {
    regionError = storeErrorMessage(error);
  }

  const address = cart.shipping_address ?? null;
  const hasAddress = Boolean(
    cart.email && address?.address_1 && address?.country_code && address?.city,
  );

  let options = [];
  let optionsError = null;
  if (hasAddress) {
    try {
      options = (await client.listShippingOptions(cart.id)).map(shippingOptionView);
    } catch (error) {
      optionsError = storeErrorMessage(error);
    }
  }

  const selectedOptionId = cart.shipping_methods?.[0]?.shipping_option_id ?? null;
  const selectedOption = options.find((option) => option.id === selectedOptionId) ?? null;
  const staleShippingOption = Boolean(selectedOptionId && options.length > 0 && !selectedOption);

  let paymentMethods = [];
  let cashOnDeliveryNotice = null;
  let methodsError = null;
  if (selectedOption && !selectedOption.quotedOnRequest) {
    try {
      // The store's own region list, narrowed by the address and the lane the
      // buyer picked. `paymentChoices` is the only place that rule lives.
      const choices = paymentChoices({
        methods: await client.listPaymentMethods(cart.region_id),
        address,
        shippingOption: selectedOption,
      });
      paymentMethods = choices.methods;
      cashOnDeliveryNotice = choices.cashOnDeliveryNotice;
    } catch (error) {
      methodsError = storeErrorMessage(error);
    }
  }

  return {
    ...state,
    countries: checkoutCountries(regions),
    regionError,
    address,
    hasAddress,
    options,
    optionsError,
    selectedOption,
    staleShippingOption,
    paymentMethods,
    cashOnDeliveryNotice,
    methodsError,
  };
}

/**
 * The confirmation page's order.
 *
 *   status 'unconfigured' | 'missing' | 'ready' | 'error'
 */
export async function readConfirmationState() {
  if (!storeApiConfigured) return { status: 'unconfigured' };

  const orderId = await readOrderId();
  if (!orderId) return { status: 'missing' };

  const client = createStoreClient();
  try {
    const order = await client.getOrder(orderId);
    if (!order) return { status: 'missing' };

    // Instructions are the store's own. Without them the page still shows the
    // reference and the WhatsApp hand-off rather than inventing steps.
    let methods = [];
    try {
      methods = await client.listPaymentMethods(order.region_id);
    } catch {
      methods = [];
    }

    return {
      status: 'ready',
      order,
      view: orderView(order),
      method: orderPaymentMethod(order, methods),
      instructions: await readOrderInstructions(),
    };
  } catch (error) {
    return { status: 'error', message: storeErrorMessage(error) };
  }
}

/* -------------------------------------------------------------------------- */
/* Mutations                                                                  */
/* -------------------------------------------------------------------------- */

/** The buyer's cart, creating one in the store's default region when needed. */
async function ensureCart(client) {
  const cartId = await readCartId();
  if (cartId) {
    const cart = await client.getCart(cartId);
    if (cart && !cart.completed_at) return cart;
  }

  const regions = await client.listRegions();
  const region = defaultRegion(regions);
  if (!region) {
    throw new Error('The shop has no selling region configured yet.');
  }

  const cart = await client.createCart({ regionId: region.id });
  if (!cart?.id) throw new Error('The shop could not start a bag. Please try again.');
  await writeCartId(cart.id);
  return cart;
}

export async function addItemToBag({ variantId, quantity } = {}) {
  if (!variantId) return { ok: false, error: 'Choose a size before adding to the bag.' };

  try {
    const client = createStoreClient();
    const cart = await ensureCart(client);
    const updated = await client.addLineItem(cart.id, variantId, clampQuantity(quantity));
    revalidateShopping();
    return { ok: true, cart: cartView(updated ?? (await client.getCart(cart.id))) };
  } catch (error) {
    return failure(error);
  }
}

export async function changeItemQuantity({ lineId, quantity } = {}) {
  if (!lineId) return { ok: false, error: 'That item is no longer in your bag.' };

  try {
    const client = createStoreClient();
    const cartId = await readCartId();
    if (!cartId) return { ok: false, error: 'Your bag has expired. Please add the piece again.' };

    const amount = Math.trunc(Number(quantity));
    const updated =
      !Number.isFinite(amount) || amount <= 0
        ? await client.removeLineItem(cartId, lineId)
        : await client.updateLineItem(cartId, lineId, clampQuantity(amount));

    revalidateShopping();
    return { ok: true, cart: cartView(updated ?? (await client.getCart(cartId))) };
  } catch (error) {
    return failure(error);
  }
}

export async function removeItemFromBag({ lineId } = {}) {
  if (!lineId) return { ok: false, error: 'That item is no longer in your bag.' };

  try {
    const client = createStoreClient();
    const cartId = await readCartId();
    if (!cartId) return { ok: false, error: 'Your bag has expired. Please add the piece again.' };

    const updated = await client.removeLineItem(cartId, lineId);
    revalidateShopping();
    return { ok: true, cart: cartView(updated ?? (await client.getCart(cartId))) };
  } catch (error) {
    return failure(error);
  }
}

/**
 * Save the contact email and delivery address.
 *
 * The address's country decides the store region, so a UK address moves the
 * cart onto the region that actually has the UK delivery lane and payment
 * providers. The country list the form offers comes from the store's regions,
 * and a country with no region is refused with a plain sentence.
 */
export async function saveCheckoutAddress(raw) {
  const client = createStoreClient();
  const cartId = await readCartId();
  if (!cartId) return { ok: false, error: CHECKOUT_MESSAGES.cartEmpty };

  const contact = validateCheckoutContact(raw);
  const addressResult = validateCheckoutAddress(raw);
  const fieldErrors = { ...contact.errors, ...addressResult.errors };
  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      error: 'Please check the highlighted fields.',
      fieldErrors,
    };
  }

  try {
    const regions = await client.listRegions();
    const region = regionForCountry(regions, addressResult.address.country_code);
    if (!region) {
      const label = countryRule(addressResult.address.country_code).label;
      return {
        ok: false,
        error: `We do not deliver to ${label} yet. Choose Pakistan or the United Kingdom, or message us on WhatsApp.`,
        fieldErrors: { country_code: `We do not deliver to ${label} yet.` },
      };
    }

    const cart = await saveAddressFlow({
      client,
      cartId,
      regionId: region.id,
      email: contact.email,
      address: addressResult.address,
    });

    revalidateShopping();
    return { ok: true, cart: cartView(cart) };
  } catch (error) {
    return failure(error);
  }
}

/**
 * Choose a delivery option. An unpriced option is never sent to the store as a
 * shipping method — it is quoted on request, and the page says so instead.
 */
export async function chooseShippingOption(optionId) {
  if (!optionId) return { ok: false, error: 'Choose a delivery option.' };

  try {
    const client = createStoreClient();
    const cartId = await readCartId();
    if (!cartId) return { ok: false, error: CHECKOUT_MESSAGES.cartEmpty };

    const options = (await client.listShippingOptions(cartId)).map(shippingOptionView);
    const option = options.find((entry) => entry.id === optionId);
    if (!option) {
      return {
        ok: false,
        error: 'That delivery option is not available for this address. Check the address and try again.',
      };
    }
    if (option.quotedOnRequest) {
      return { ok: false, code: 'shipping_unpriced', error: CHECKOUT_MESSAGES.shippingUnpriced };
    }

    const cart = await client.addShippingMethod(cartId, option.id);
    revalidateShopping();
    return { ok: true, cart: cartView(cart) };
  } catch (error) {
    return failure(error);
  }
}

function scheduleOrderConversion({ order, cart, paymentProviderId, paymentSession }) {
  const mergedOrder = {
    ...cart,
    ...order,
    items: Array.isArray(order?.items) && order.items.length > 0 ? order.items : cart?.items ?? [],
    total: order?.total ?? cart?.total,
    currency_code: order?.currency_code ?? cart?.currency_code,
  };
  const eligibility = orderMetaEligibility({
    order,
    method: {
      provider_id: paymentProviderId,
      method: paymentSession?.data?.method ?? null,
    },
  });
  if (!eligibility.eligible) return;

  const view = orderView(mergedOrder);
  if (!view) return;
  scheduleMetaPurchaseConversion({
    orderId: order.id,
    items: view.items.map((item) => ({
      sku: item.productSku || item.sku,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
    value: view.total,
    currency: view.currencyCode.toUpperCase(),
    eventSourceUrl: `${SITE_URL.replace(/\/+$/, '')}/checkout/confirmation`,
  });
}

/**
 * Place the order.
 *
 * Delegates to `placeOrderFlow`, then clears the cart cookie and remembers the
 * order id so the confirmation page can read the order the store just returned.
 */
export async function placeOrder(providerId) {
  const client = createStoreClient();
  const cartId = await readCartId();
  if (!cartId) return { ok: false, error: CHECKOUT_MESSAGES.cartEmpty };

  let cart = null;
  let methods = null;
  try {
    cart = await client.getCart(cartId);
    if (!cart) return { ok: false, error: CHECKOUT_MESSAGES.cartEmpty };
    methods = await client.listPaymentMethods(cart.region_id);
  } catch (error) {
    return failure(error);
  }

  const result = await placeOrderFlow({
    client,
    cartId,
    cart,
    paymentProviderId: providerId,
    paymentMethods: methods,
  });

  if (!result.ok) return { ok: false, error: result.message, code: result.code };

  try {
    await writeOrderId(result.order.id);
    await writeOrderInstructions(result.paymentSession?.data ?? null);
    await clearCartId();
  } catch (error) {
    // The order exists; only the cookie write failed. Do not claim failure.
    scheduleOrderConversion({
      order: result.order,
      cart,
      paymentProviderId: providerId,
      paymentSession: result.paymentSession,
    });
    return { ok: true, orderId: result.order.id };
  }

  scheduleOrderConversion({
    order: result.order,
    cart,
    paymentProviderId: providerId,
    paymentSession: result.paymentSession,
  });
  revalidateShopping();
  revalidatePath('/checkout/confirmation');
  return { ok: true, orderId: result.order.id };
}
