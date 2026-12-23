'use server';

/**
 * Server Actions for the shopping flow.
 *
 * Forms and the cart drawer call these. They return plain serialisable results
 * (`{ ok, error, cart, fieldErrors }`) so a client component can show the store's
 * answer — including a refusal — without ever calling the store itself.
 *
 * `placeOrderAction` redirects only after the store returned an order; every
 * failure comes back as a message on the checkout page.
 */

import { redirect } from 'next/navigation';
import {
  addItemToBag,
  changeItemQuantity,
  chooseShippingOption,
  placeOrder,
  readDrawerState,
  removeItemFromBag,
  saveCheckoutAddress,
} from './cart-service';
import { verifyTurnstileSubmission } from './turnstile.js';

function value(formData, name) {
  const entry = formData?.get?.(name);
  return typeof entry === 'string' ? entry : '';
}

/** The cart drawer's read. */
export async function getCartDrawerAction() {
  return readDrawerState();
}

/** Add a variant to the bag (called by the product page, not a plain form). */
export async function addItemAction(input = {}) {
  return addItemToBag({
    variantId: typeof input.variantId === 'string' ? input.variantId : '',
    quantity: Number(input.quantity) || 1,
  });
}

/**
 * Set one line's quantity. Used as a `<form action>` on the cart page (FormData)
 * and called directly by the drawer (FormData built by hand).
 */
export async function updateQuantityAction(formData) {
  return changeItemQuantity({
    lineId: value(formData, 'lineId'),
    quantity: Number(value(formData, 'quantity')),
  });
}

/** Remove one line. */
export async function removeItemAction(formData) {
  return removeItemFromBag({ lineId: value(formData, 'lineId') });
}

/** Save the email and delivery address (checkout step 1). */
export async function saveAddressAction(prevState, formData) {
  return saveCheckoutAddress({
    email: value(formData, 'email'),
    first_name: value(formData, 'first_name'),
    last_name: value(formData, 'last_name'),
    phone: value(formData, 'phone'),
    address_1: value(formData, 'address_1'),
    address_2: value(formData, 'address_2'),
    country_code: value(formData, 'country_code'),
    province: value(formData, 'province'),
    city: value(formData, 'city'),
    city_other: value(formData, 'city_other'),
    postal_code: value(formData, 'postal_code'),
  });
}

/** Choose a priced delivery option (checkout step 2). */
export async function chooseShippingAction(prevState, formData) {
  return chooseShippingOption(value(formData, 'option_id'));
}

/** Choose a payment method and place the order (checkout step 3). */
export async function placeOrderAction(prevState, formData) {
  const providerId = value(formData, 'provider_id');
  const check = await verifyTurnstileSubmission(formData);
  if (!check.ok) return { error: check.error, code: check.code };
  if (check.skipped && check.skipped !== 'disabled') {
    console.warn(
      '[turnstile] allowed Place order without verification:',
      check.skipped,
      check.reason ?? '',
    );
  }
  const result = await placeOrder(providerId);
  if (!result.ok) return { error: result.error, code: result.code ?? null };
  redirect('/checkout/confirmation');
}
