/**
 * Delivery and payment rules for checkout, as pure functions.
 *
 * The store is the source of truth for which delivery options exist, what they
 * cost and which payment methods a region offers. This module only decides how
 * to read those answers honestly:
 *
 *   * an option with no amount, or marked `data.unpriced`, is *quoted on
 *     request*, never "free";
 *   * a payment method the store marks `delivery_restriction: "karachi"` is
 *     only offered when the buyer's address is in Karachi and the chosen
 *     delivery option is the Karachi lane — the same two things the store's own
 *     completion guard checks;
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
  return (option?.type?.code ?? option?.code ?? null) === KARACHI_LANE_CODE;
}

/**
 * A `GET /store/shipping-options?cart_id=` option -> the view the checkout renders.
 *
 * `amount` is the price the store calculated for this cart, or null when the
 * store has no price for it (the United Kingdom lane today). A null amount, or
 * an option the store marks `data.unpriced` (whatever placeholder amount it
 * carries), is always rendered as "quoted on request", never as zero.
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
    quotedOnRequest: amount === null || option?.data?.unpriced === true,
    isKarachiLane: isKarachiLane(option),
  };
}

/**
 * A city name in the one form the address form and the store both compare in:
 * trimmed, accent-free and lowercase, so `Karachi` and `Karāchi` are the same.
 * Deliberately not a geocoder — the address form asks for a city from a list.
 */
function normalizedCity(city) {
  return String(city ?? '')
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * True when the entered address is in the one city the shop takes cash on
 * delivery for. The store's completion guard checks the same thing, so this is
 * what decides whether the option may be shown at all.
 */
export function isKarachiAddress(address) {
  return (
    String(address?.country_code ?? '').toLowerCase() === 'pk' &&
    normalizedCity(address?.city) === 'karachi'
  );
}

/**
 * The payment methods the buyer may choose for this address and delivery option.
 *
 * `methods` is the store's `GET /store/payment-methods?region_id=` answer, which
 * already excludes what the region does not have (Cash on Delivery is not
 * attached to the United Kingdom region). Its `delivery_restriction` field is
 * the store's own statement of the rule, so it is read here and nowhere else —
 * this function is the single place the storefront decides what to offer.
 */
export function paymentChoices({ methods = [], address = null, shippingOption = null } = {}) {
  const list = methods ?? [];
  const offered = list.filter((method) => paymentMethodAllowed(method, { address, shippingOption }));
  const restricted = list.filter((method) => paymentMethodIsKarachiOnly(method));
  const cashOnDeliveryOffered = offered.some((method) => paymentMethodIsKarachiOnly(method));

  let cashOnDeliveryNotice = null;
  if (restricted.length > 0 && !cashOnDeliveryOffered) {
    cashOnDeliveryNotice =
      isKarachiAddress(address) && !isKarachiLane(shippingOption)
        ? CHECKOUT_MESSAGES.codNeedsKarachiLane
        : CHECKOUT_MESSAGES.codOutsideKarachiNotice;
  }

  return { methods: offered, cashOnDeliveryNotice };
}

/** True when the store describes this method as the Karachi-only one. */
export function paymentMethodIsKarachiOnly(method) {
  return (method?.delivery_restriction ?? null) === 'karachi';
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

/**
 * A payment method can be chosen, but is this one acceptable for the address and
 * the delivery lane the buyer picked?
 */
export function paymentMethodAllowed(method, { address = null, shippingOption = null } = {}) {
  if (!method) return false;
  const restriction = method.delivery_restriction ?? null;
  if (!restriction) return true;
  // Karachi-only: the store's completion guard wants the Karachi lane *and* a
  // Karachi address, so both are required here rather than letting the buyer
  // reach the last step and be refused there.
  if (restriction === 'karachi') return isKarachiAddress(address) && isKarachiLane(shippingOption);
  // An unknown restriction is treated as not offered rather than guessed.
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
  codOutsideKarachiNotice:
    'Cash on delivery is available in Karachi only. Choose bank transfer — transfer to our account and send the screenshot on WhatsApp, and we will confirm the order with you.',
  codNeedsKarachiLane:
    'Cash on delivery comes with the Karachi delivery option. Choose it under Delivery, or pay by bank transfer.',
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
  } else if (
    !paymentMethodAllowed(paymentMethod, { address: cart?.shipping_address, shippingOption })
  ) {
    blockers.push({
      code: 'payment_unavailable',
      message: paymentMethodIsKarachiOnly(paymentMethod)
        ? CHECKOUT_MESSAGES.codOutsideKarachi
        : CHECKOUT_MESSAGES.paymentUnavailable,
    });
  }

  return blockers;
}
