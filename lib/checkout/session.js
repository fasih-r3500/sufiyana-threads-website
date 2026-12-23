/**
 * The two cookies the shopping flow needs.
 *
 *   st_cart_id   the store cart the buyer is filling. HttpOnly: the browser
 *                cannot invent or edit a cart id, it only carries the one the
 *                server set.
 *   st_order_id  the order just placed, so the confirmation page can read it
 *                after the cart cookie is cleared.
 *
 * Reads happen in Server Components; writes only happen in Server Actions or
 * Route Handlers (Next.js refuses cookie writes during a page render).
 */

import { cookies } from 'next/headers';

export const CART_COOKIE = 'st_cart_id';
export const ORDER_COOKIE = 'st_order_id';
export const INSTRUCTIONS_COOKIE = 'st_order_instructions';

// The confirmation page shows the buyer's name, address and phone. Two hours
// keeps that window short on a shared device; after that the page asks the
// buyer to check their confirmation email or message WhatsApp with the reference.
export const ORDER_COOKIE_MAX_AGE = 60 * 60 * 2;

function baseOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

export async function readCartId() {
  const store = await cookies();
  return store.get(CART_COOKIE)?.value ?? null;
}

export async function writeCartId(cartId) {
  if (!cartId) return;
  const store = await cookies();
  store.set(CART_COOKIE, cartId, { ...baseOptions(), maxAge: 60 * 60 * 24 * 30 });
}

export async function clearCartId() {
  const store = await cookies();
  store.set(CART_COOKIE, '', { ...baseOptions(), maxAge: 0 });
}

export async function readOrderId() {
  const store = await cookies();
  return store.get(ORDER_COOKIE)?.value ?? null;
}

export async function writeOrderId(orderId) {
  if (!orderId) return;
  const store = await cookies();
  store.set(ORDER_COOKIE, orderId, { ...baseOptions(), maxAge: ORDER_COOKIE_MAX_AGE });
}

/**
 * The payment session's public instructions (bank details, amount, WhatsApp link),
 * kept only long enough for the confirmation page. They are the store's words,
 * not text written by the storefront.
 */
export async function writeOrderInstructions(data) {
  const store = await cookies();
  if (!data) {
    store.set(INSTRUCTIONS_COOKIE, '', { ...baseOptions(), maxAge: 0 });
    return;
  }

  const payload = {
    method: typeof data.method === 'string' ? data.method : null,
    lines: Array.isArray(data.instructions) ? data.instructions : [],
    whatsapp_url: typeof data.whatsapp_url === 'string' ? data.whatsapp_url : null,
    hold_hours: Number.isFinite(Number(data.hold_hours)) ? Number(data.hold_hours) : null,
  };

  store.set(INSTRUCTIONS_COOKIE, JSON.stringify(payload), {
    ...baseOptions(),
    maxAge: ORDER_COOKIE_MAX_AGE,
  });
}

export async function readOrderInstructions() {
  const store = await cookies();
  const raw = store.get(INSTRUCTIONS_COOKIE)?.value;
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}
