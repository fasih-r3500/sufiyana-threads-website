/**
 * Delivery and payment rules for checkout, as pure functions.
 *
 * The store is the source of truth for which delivery options exist, what they
 * cost and which payment methods a region offers. This module only decides how
 * to read those answers honestly:
 *
 *   * an option with no amount is *quoted on request*, never "free";
 *   * a payment method that says it is Karachi-only is only offered when the
 *     selected delivery option is the Karachi lane;
 *   * completion is blocked, with a sentence the buyer can act on, when any of
 *     those answers is missing or unpriced.
 *
 * `KARACHI_LANE_CODE` mirrors the store's own shipping-option type code
 * (`karachi-delivery`, created by the backend's bootstrap script). It is the one
 * lane the storefront must recognise to keep Cash on Delivery honest.
 */

export const KARACHI_LANE_CODE = 'karachi-delivery';

/** BigNumber-ish values (number, numeric string, decimal object) -> number | null. */
export function amountToNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value);
  }
  if (value && typeof value === 'object') {
    if (typeof value.numeric === 'number' && Number.isFinite(value.numeric)) return value.numeric;
    if (typeof value.numeric === 'string' && Number.isFinite(Number(value.numeric))) {
      return Number(value.numeric);
    }
    if (typeof value.toNumber === 'function') {
      const called = value.toNumber();
      if (typeof called === 'number' && Number.isFinite(called)) return called;
    }
  }
  return null;
}

/** True when the store says this option is the Karachi delivery lane. */
export function isKarachiLane(option) {
  const code = option?.type?.code ?? option?.code ?? null;
  if (code === KARACHI_LANE_CODE) return true;
  // A store admin may rename the option type; the option itself still says where it delivers.
  return /karachi/i.test(String(option?.name ?? ''));
}

/**
 * A `GET /store/shipping-options?cart_id=` option -> the view the checkout renders.
 *
 * `amount` is the price the store calculated for this cart, or null when the
 * store has no price for it (the United Kingdom lane today). A null amount is
 * always rendered as "quoted on request", never as zero.
 */
export function shippingOptionView(option) {
  const amount =
    amountToNumber(option?.amount) ?? amountToNumber(option?.calculated_price?.calculated_amount);

  return {
    id: option?.id ?? '',
    name: option?.name ?? 'Delivery',
    description: option?.type?.description ?? '',
    code: option?.type?.code ?? option?.code ?? null,
    amount,
    quotedOnRequest: amount === null,
    isKarachiLane: isKarachiLane(option),
  };
}

/**
 * The payment methods the buyer may choose for the selected delivery option.
 *
 * `methods` is the store's `GET /store/payment-methods?region_id=` answer, which
 * already excludes what the region does not have (Cash on Delivery is not
 * attached to the United Kingdom region). A method with a `karachi` restriction
 * is further limited to the Karachi delivery lane, matching the store's own
 * completion guard.
 */
export function availablePaymentMethods(methods = [], shippingOption = null) {
  return (methods ?? []).filter((method) => {
    const restriction = method?.delivery_restriction ?? null;
    if (!restriction) return true;
    if (restriction === 'karachi') return Boolean(shippingOption?.isKarachiLane);
    // An unknown restriction is treated as not offered rather than guessed.
    return false;
  });
}

function hasAddress(cart) {
  const address = cart?.shipping_address ?? null;
  return Boolean(
    address &&
      address.address_1 &&
      address.city &&
      address.country_code &&
      (address.first_name || address.last_name),
  );
}

/** A payment method can be chosen, but is this one acceptable for the lane? */
export function paymentMethodAllowed(method, shippingOption) {
  if (!method) return false;
  const restriction = method.delivery_restriction ?? null;
  if (!restriction) return true;
  if (restriction === 'karachi') return Boolean(shippingOption?.isKarachiLane);
  return false;
}

export const CHECKOUT_MESSAGES = {
  cartEmpty: 'Your bag is empty. Add a piece before checking out.',
  contactMissing: 'Add an email address and a delivery address before placing your order.',
  addressMissing: 'Add a delivery address before placing your order.',
  shippingMissing:
    'We have no delivery option for this address. Check the address, or message us on WhatsApp and we will arrange delivery.',
  shippingUnpriced:
    'Delivery to this address is quoted on request — the shop has not set a delivery price for it yet, so this order cannot be completed here. Message us on WhatsApp and we will confirm the courier rate with you.',
  paymentMissing: 'Choose a payment method before placing your order.',
  paymentUnavailable: 'That payment method is not available for this delivery option.',
  codOutsideKarachi: 'Cash on Delivery is only available for delivery in Karachi.',
  storeError: 'We could not reach the shop just now. Please try again in a moment.',
};

/**
 * Everything that stops a cart from being completed right now, in the order a
 * buyer should fix it. Empty means the order may be placed.
 */
export function checkoutBlockers({ cart, shippingOption, paymentMethod } = {}) {
  const blockers = [];
  const items = cart?.items ?? [];

  if (!cart?.id || items.length === 0) {
    blockers.push({ code: 'cart_empty', message: CHECKOUT_MESSAGES.cartEmpty });
  }
  if (!cart?.email) {
    blockers.push({ code: 'contact_missing', message: CHECKOUT_MESSAGES.contactMissing });
  }
  if (!hasAddress(cart)) {
    blockers.push({ code: 'address_missing', message: CHECKOUT_MESSAGES.addressMissing });
  }
  if (!shippingOption) {
    blockers.push({ code: 'shipping_missing', message: CHECKOUT_MESSAGES.shippingMissing });
  } else if (shippingOption.quotedOnRequest) {
    blockers.push({ code: 'shipping_unpriced', message: CHECKOUT_MESSAGES.shippingUnpriced });
  }
  if (!paymentMethod) {
    blockers.push({ code: 'payment_missing', message: CHECKOUT_MESSAGES.paymentMissing });
  } else if (!paymentMethodAllowed(paymentMethod, shippingOption)) {
    blockers.push({
      code: 'payment_unavailable',
      message:
        paymentMethod.delivery_restriction === 'karachi'
          ? CHECKOUT_MESSAGES.codOutsideKarachi
          : CHECKOUT_MESSAGES.paymentUnavailable,
    });
  }

  return blockers;
}

export function canCompleteCheckout(input) {
  return checkoutBlockers(input).length === 0;
}
