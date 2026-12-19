import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  OTHER_CITY,
  PK_CITIES,
  PK_PROVINCES,
  cityFromInput,
  provinceForCity,
  validateCheckoutAddress,
  validateCheckoutContact,
} from '../lib/checkout/address.js';
import {
  CHECKOUT_MESSAGES,
  checkoutBlockers,
  isKarachiAddress,
  paymentChoices,
  shippingOptionView,
} from '../lib/checkout/lanes.js';
import { checkoutCountries, defaultRegion, regionForCountry } from '../lib/checkout/regions.js';
import { placeOrderFlow, saveAddressFlow } from '../lib/checkout/flow.js';
import {
  isCashOnDelivery,
  orderReference,
  orderView,
  orderWhatsAppMessage,
} from '../lib/checkout/order-view.js';
import { cartView } from '../lib/checkout/cart-view.js';

const pkAddress = {
  first_name: 'Ayesha',
  last_name: 'Khan',
  phone: '+92 300 1234567',
  address_1: 'Flat 4, Sea View Apartments',
  city: 'Karachi',
  province: 'SD',
  country_code: 'PK',
};

const lahoreAddress = {
  ...pkAddress,
  address_1: 'House 12, Gulberg III',
  city: 'Lahore',
  province: 'PB',
};

const ukAddress = {
  first_name: 'James',
  last_name: 'Whitfield',
  phone: '+44 7700 900123',
  address_1: '12 Rosewood Terrace',
  city: 'Leeds',
  postal_code: 'LS1 4AP',
  country_code: 'gb',
};

const bankMethod = {
  method: 'bank_transfer',
  provider_id: 'pp_bank_transfer_manual',
  label: 'Bank transfer',
  summary: 'Transfer to our account, then send the screenshot on WhatsApp.',
  delivery_restriction: null,
  hold_hours: 48,
  steps: ['Place the order and note your order number.'],
};

const codMethod = {
  method: 'cod',
  provider_id: 'pp_cod_manual',
  label: 'Cash on Delivery',
  summary: 'Karachi only. Pay the rider in cash when your order arrives.',
  delivery_restriction: 'karachi',
  hold_hours: null,
  steps: ['Choose the Karachi delivery option.'],
};

function cartFor(address, options = {}) {
  return {
    id: options.id ?? 'cart_1',
    region_id: options.regionId ?? 'reg_pk',
    currency_code: 'pkr',
    email: 'ayesha@example.com',
    items: [
      {
        id: 'line_1',
        quantity: 1,
        unit_price: 6500,
        total: 6500,
        product_title: 'ST-SC26-051',
        variant_title: 'M',
        variant_sku: 'ST-SC26-051-M',
      },
    ],
    shipping_address: address,
    shipping_methods: options.shippingMethod ? [options.shippingMethod] : [],
    item_total: 6500,
    shipping_total: options.shippingTotal ?? 0,
    total: options.total ?? 6500,
  };
}

const karachiOption = {
  id: 'so_karachi',
  name: 'Delivery in Karachi',
  amount: 0,
  type: { code: 'karachi-delivery', description: 'Delivery inside Karachi.' },
};

const pakistanOption = {
  id: 'so_pakistan',
  name: 'Delivery in Pakistan',
  amount: 500,
  type: { code: 'pakistan-delivery', description: 'Delivery anywhere in Pakistan outside Karachi.' },
};

const ukOption = {
  id: 'so_uk',
  name: 'Delivery to the United Kingdom',
  data: { unpriced: true },
  type: { code: 'uk-delivery', description: 'Courier delivery to the United Kingdom.' },
};

function mockClient({ cart, options = [], methods = [], completion = null, failOn = null } = {}) {
  const calls = [];
  const record = (name, ...args) => {
    calls.push([name, ...args]);
    if (failOn === name) throw new Error('backend suspended');
  };

  return {
    calls,
    getCart: async (cartId) => {
      record('getCart', cartId);
      return cart;
    },
    listShippingOptions: async (cartId) => {
      record('listShippingOptions', cartId);
      return options;
    },
    listPaymentMethods: async (regionId) => {
      record('listPaymentMethods', regionId);
      return methods;
    },
    createPaymentCollection: async (cartId) => {
      record('createPaymentCollection', cartId);
      return { id: 'paycol_1' };
    },
    createPaymentSession: async (collectionId, providerId) => {
      record('createPaymentSession', collectionId, providerId);
      return { collection: { id: collectionId }, session: { provider_id: providerId } };
    },
    completeCart: async (cartId) => {
      record('completeCart', cartId);
      return (
        completion ?? {
          type: 'order',
          order: {
            id: 'order_1',
            display_id: 1042,
            total: 7000,
            currency_code: 'pkr',
          },
        }
      );
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Address rules per country                                                  */
/* -------------------------------------------------------------------------- */

describe('checkout address rules per country', () => {
  test('a Pakistani address needs a city, and a province only when the city is not listed', () => {
    const complete = validateCheckoutAddress(pkAddress);
    assert.equal(complete.ok, true);
    assert.equal(complete.address.country_code, 'pk');
    assert.equal(complete.address.province, 'SD');
    assert.equal(complete.address.city, 'Karachi');

    // A listed city already carries its province; an unlisted one needs one.
    const listedWithoutProvince = validateCheckoutAddress({ ...pkAddress, province: '' });
    assert.equal(listedWithoutProvince.ok, true);

    const unlistedWithoutProvince = validateCheckoutAddress({
      ...pkAddress,
      city: OTHER_CITY,
      city_other: 'Thatta',
      province: '',
    });
    assert.equal(unlistedWithoutProvince.ok, false);
    assert.match(unlistedWithoutProvince.errors.province, /province/i);

    const noCity = validateCheckoutAddress({ ...pkAddress, city: '' });
    assert.equal(noCity.ok, false);
    assert.match(noCity.errors.city, /city/i);
  });

  test('the province follows the city, so Karachi always reaches the store as Sindh', () => {
    // A stale or crafted province is corrected from the city, never carried
    // through: the store's Karachi zone matches on `SD` + `Karachi`.
    const mismatched = validateCheckoutAddress({ ...pkAddress, province: 'PB' });
    assert.equal(mismatched.ok, true);
    assert.equal(mismatched.address.province, 'SD');

    const withoutProvince = validateCheckoutAddress({ ...pkAddress, province: '' });
    assert.equal(withoutProvince.ok, true);
    assert.equal(withoutProvince.address.province, 'SD');

    const lahore = validateCheckoutAddress(lahoreAddress);
    assert.equal(lahore.address.province, 'PB');
  });

  test('the city is a fixed choice, Karachi first, with a way to say "somewhere else"', () => {
    assert.equal(PK_CITIES[0].city, 'Karachi');
    assert.equal(PK_CITIES[0].province, 'SD');
    assert.ok(PK_CITIES.some((entry) => entry.city === 'Lahore' && entry.province === 'PB'));
    assert.ok(PK_CITIES.length >= PK_PROVINCES.length);

    // A listed city needs no separate province.
    assert.equal(provinceForCity('Karachi'), 'SD');
    assert.equal(provinceForCity('karachi'), 'SD');
    assert.equal(provinceForCity('Karachi Cantt'), null);

    // "Another city" carries the typed name and the buyer's province.
    const other = validateCheckoutAddress({
      ...pkAddress,
      city: OTHER_CITY,
      city_other: 'Thatta',
      province: 'SD',
    });
    assert.equal(other.ok, true);
    assert.equal(other.address.city, 'Thatta');
    assert.equal(other.address.province, 'SD');

    const otherWithoutProvince = validateCheckoutAddress({
      ...pkAddress,
      city: OTHER_CITY,
      city_other: 'Thatta',
      province: '',
    });
    assert.equal(otherWithoutProvince.ok, false);
    assert.match(otherWithoutProvince.errors.province, /province/i);

    // Typing a listed city under "Another city" saves the listed spelling and
    // its province, so the store's `SD` + `Karachi` zone still matches.
    for (const [typed, typedProvince] of [['karachi', 'SD'], [' Karāchi ', 'PB'], ['KARACHI', '']]) {
      const typedKarachi = validateCheckoutAddress({
        ...pkAddress,
        city: OTHER_CITY,
        city_other: typed,
        province: typedProvince,
      });
      assert.equal(typedKarachi.ok, true, typed);
      assert.equal(typedKarachi.address.city, 'Karachi', typed);
      assert.equal(typedKarachi.address.province, 'SD', typed);
    }

    assert.equal(cityFromInput({ city: OTHER_CITY, city_other: ' Thatta ' }), 'Thatta');
    assert.equal(cityFromInput({ city: 'Karachi', city_other: '' }), 'Karachi');
  });

  test('a United Kingdom address needs a postcode, not a province', () => {
    const complete = validateCheckoutAddress(ukAddress);
    assert.equal(complete.ok, true);
    assert.equal(complete.address.country_code, 'gb');
    assert.equal(complete.address.postal_code, 'LS1 4AP');
    assert.equal(complete.address.province, undefined);

    const noPostcode = validateCheckoutAddress({ ...ukAddress, postal_code: '' });
    assert.equal(noPostcode.ok, false);
    assert.match(noPostcode.errors.postal_code, /postcode/i);

    // A province is never required for the UK lane.
    const withoutProvince = validateCheckoutAddress({ ...ukAddress, province: '' });
    assert.equal(withoutProvince.ok, true);
  });

  test('shared fields are required and the contact email is validated', () => {
    const missing = validateCheckoutAddress({ country_code: 'gb' });
    assert.equal(missing.ok, false);
    for (const field of ['first_name', 'last_name', 'phone', 'address_1', 'city']) {
      assert.ok(missing.errors[field], `${field} should be required`);
    }

    assert.equal(validateCheckoutContact({ email: 'not-an-email' }).ok, false);
    assert.equal(validateCheckoutContact({ email: 'Ayesha@Example.com' }).email, 'ayesha@example.com');
  });

  test('the city list offers Karachi under Sindh and nowhere else', () => {
    const sindh = PK_PROVINCES.find((entry) => entry.code === 'SD');
    assert.ok(sindh.cities.includes('Karachi'));
    assert.deepEqual(
      PK_CITIES.filter((entry) => entry.city === 'Karachi').map((entry) => entry.province),
      ['SD'],
    );
    assert.equal(provinceForCity('Lahore'), 'PB');
  });
});

/* -------------------------------------------------------------------------- */
/* Regions come from the store                                                */
/* -------------------------------------------------------------------------- */

describe('checkout countries and regions', () => {
  const regions = [
    {
      id: 'reg_uk',
      name: 'United Kingdom',
      currency_code: 'pkr',
      countries: [{ iso_2: 'gb', display_name: 'United Kingdom' }],
    },
    {
      id: 'reg_pk',
      name: 'Pakistan',
      currency_code: 'pkr',
      countries: [
        { iso_2: 'pk', display_name: 'Pakistan' },
        { iso_2: 'qa', display_name: 'Qatar' },
      ],
    },
  ];

  test('the country choices are the store regions, Pakistan and the UK first', () => {
    const countries = checkoutCountries(regions);
    assert.deepEqual(
      countries.map((entry) => entry.code),
      ['pk', 'gb', 'qa'],
    );
    assert.equal(countries[0].regionId, 'reg_pk');
    assert.equal(countries[0].currencyCode, 'pkr');
  });

  test('a country resolves to the region that prices the cart', () => {
    assert.equal(regionForCountry(regions, 'GB').id, 'reg_uk');
    assert.equal(regionForCountry(regions, 'pk').id, 'reg_pk');
    assert.equal(regionForCountry(regions, 'us'), null);
    assert.equal(defaultRegion(regions).id, 'reg_pk');
  });
});

/* -------------------------------------------------------------------------- */
/* Delivery and payment honesty                                               */
/* -------------------------------------------------------------------------- */

describe('delivery option pricing and payment availability', () => {
  test('an option with no amount is quoted on request, never zero', () => {
    const view = shippingOptionView(ukOption);
    assert.equal(view.amount, null);
    assert.equal(view.quotedOnRequest, true);
    assert.equal(view.name, 'Delivery to the United Kingdom');
  });

  test('an option the store marks unpriced is quoted even with a placeholder amount', () => {
    const view = shippingOptionView({ ...ukOption, amount: 0 });
    assert.equal(view.quotedOnRequest, true);

    const blockers = checkoutBlockers({
      cart: cartFor(ukAddress, { regionId: 'reg_uk' }),
      shippingOption: view,
      paymentMethod: bankMethod,
    });
    assert.ok(blockers.some((blocker) => blocker.code === 'shipping_unpriced'));
  });

  test('a renamed lane is only the Karachi lane by its type code, never by its name', () => {
    const renamedPakistan = shippingOptionView({ ...pakistanOption, name: 'Karachi & beyond' });
    assert.equal(renamedPakistan.isKarachiLane, false);
    assert.deepEqual(
      paymentChoices({
        methods: [bankMethod, codMethod],
        address: validateCheckoutAddress(pkAddress).address,
        shippingOption: renamedPakistan,
      }).methods.map((m) => m.method),
      ['bank_transfer'],
    );

    const renamedKarachi = shippingOptionView({ ...karachiOption, name: 'City courier' });
    assert.equal(renamedKarachi.isKarachiLane, true);
  });

  test('a priced option keeps the store amount and is not marked quoted', () => {
    const view = shippingOptionView(pakistanOption);
    assert.equal(view.amount, 500);
    assert.equal(view.quotedOnRequest, false);
  });

  test('a Karachi address with the Karachi lane is offered Cash on Delivery', () => {
    const choices = paymentChoices({
      methods: [bankMethod, codMethod],
      address: validateCheckoutAddress(pkAddress).address,
      shippingOption: shippingOptionView(karachiOption),
    });

    assert.deepEqual(
      choices.methods.map((method) => method.method),
      ['bank_transfer', 'cod'],
    );
    assert.equal(choices.cashOnDeliveryNotice, null);
    assert.equal(isKarachiAddress({ country_code: 'PK', city: 'Karāchi' }), true);
    assert.equal(isKarachiAddress({ country_code: 'pk', city: 'Lahore' }), false);
    assert.equal(isKarachiAddress({ country_code: 'gb', city: 'Karachi' }), false);
  });

  test('a Lahore address is not offered Cash on Delivery and is told why', () => {
    const choices = paymentChoices({
      methods: [bankMethod, codMethod],
      address: validateCheckoutAddress(lahoreAddress).address,
      shippingOption: shippingOptionView(pakistanOption),
    });

    assert.deepEqual(
      choices.methods.map((method) => method.method),
      ['bank_transfer'],
    );
    assert.match(choices.cashOnDeliveryNotice, /cash on delivery is available in Karachi only/i);
    assert.match(choices.cashOnDeliveryNotice, /bank transfer/i);
  });

  test('a Karachi address keeps Cash on Delivery off a delivery lane the store refuses it on', () => {
    const choices = paymentChoices({
      methods: [bankMethod, codMethod],
      address: validateCheckoutAddress(pkAddress).address,
      shippingOption: shippingOptionView(pakistanOption),
    });

    assert.deepEqual(
      choices.methods.map((method) => method.method),
      ['bank_transfer'],
    );
    assert.match(choices.cashOnDeliveryNotice, /Karachi delivery option/i);
  });

  test('a United Kingdom address is offered neither Cash on Delivery nor an explanation of it', () => {
    // The UK region's own list already has no COD, so there is no promise to explain.
    const choices = paymentChoices({
      methods: [bankMethod],
      address: validateCheckoutAddress(ukAddress).address,
      shippingOption: shippingOptionView(ukOption),
    });

    assert.deepEqual(
      choices.methods.map((method) => method.method),
      ['bank_transfer'],
    );
    assert.equal(choices.cashOnDeliveryNotice, null);

    // Even a caller who lets COD through cannot get it offered for a UK address.
    const withCod = paymentChoices({
      methods: [bankMethod, codMethod],
      address: validateCheckoutAddress(ukAddress).address,
      shippingOption: shippingOptionView({ ...ukOption, amount: 500, data: { unpriced: false } }),
    });
    assert.deepEqual(
      withCod.methods.map((method) => method.method),
      ['bank_transfer'],
    );
  });

  test('changing the address from Karachi to Lahore removes Cash on Delivery before submission', () => {
    const methods = [bankMethod, codMethod];
    // The buyer picked the Karachi lane while the address said Karachi.
    const shippingOption = shippingOptionView(karachiOption);

    const karachi = paymentChoices({
      methods,
      address: validateCheckoutAddress(pkAddress).address,
      shippingOption,
    });
    assert.equal(karachi.methods.some((method) => method.method === 'cod'), true);

    // The same saved option, with the address edited to Lahore: the address now
    // decides, so the option is gone and the reason is shown.
    const lahore = paymentChoices({
      methods,
      address: validateCheckoutAddress(lahoreAddress).address,
      shippingOption,
    });
    assert.equal(lahore.methods.some((method) => method.method === 'cod'), false);
    assert.match(lahore.cashOnDeliveryNotice, /cash on delivery is available in Karachi only/i);

    // The last step refuses it too, before any payment session is created.
    const blockers = checkoutBlockers({
      cart: cartFor(lahoreAddress, {
        shippingMethod: { id: 'sm_1', shipping_option_id: 'so_karachi', amount: 0 },
      }),
      shippingOption,
      paymentMethod: codMethod,
    });
    const blocked = blockers.find((blocker) => blocker.code === 'payment_unavailable');
    assert.ok(blocked);
    assert.match(blocked.message, /Karachi/i);
  });

  test('an unpriced UK option blocks completion with a quoted-on-request message', () => {
    const cart = cartFor(ukAddress, {
      regionId: 'reg_uk',
      shippingMethod: { id: 'sm_1', shipping_option_id: 'so_uk', amount: 0 },
    });
    const blockers = checkoutBlockers({
      cart,
      shippingOption: shippingOptionView(ukOption),
      paymentMethod: bankMethod,
    });

    const unpriced = blockers.find((blocker) => blocker.code === 'shipping_unpriced');
    assert.ok(unpriced, 'the unpriced lane must block completion');
    assert.match(unpriced.message, /quoted on request/i);
    assert.match(unpriced.message, /not free|not been set|has not set/i);
  });
});

/* -------------------------------------------------------------------------- */
/* Order placement against a mocked store client                              */
/* -------------------------------------------------------------------------- */

describe('placeOrderFlow against a mocked store client', () => {
  test('a Pakistan bank-transfer order completes and returns the store order', async () => {
    const cart = cartFor(pkAddress, {
      shippingMethod: { id: 'sm_1', shipping_option_id: 'so_pakistan', amount: 500 },
      shippingTotal: 500,
      total: 7000,
    });
    const client = mockClient({
      cart,
      options: [pakistanOption],
      methods: [bankMethod, codMethod],
    });

    const result = await placeOrderFlow({
      client,
      cartId: cart.id,
      paymentProviderId: 'pp_bank_transfer_manual',
    });

    assert.equal(result.ok, true);
    assert.equal(result.order.id, 'order_1');
    assert.equal(result.order.display_id, 1042);

    assert.deepEqual(client.calls, [
      ['getCart', 'cart_1'],
      ['listShippingOptions', 'cart_1'],
      ['listPaymentMethods', 'reg_pk'],
      ['createPaymentCollection', 'cart_1'],
      ['createPaymentSession', 'paycol_1', 'pp_bank_transfer_manual'],
      ['completeCart', 'cart_1'],
    ]);

    // The confirmation page's reference and total come from the order object.
    assert.equal(orderReference(result.order), '#ST-1042');
    assert.equal(orderView(result.order).total, 7000);
  });

  test('a Karachi Cash on Delivery order is allowed on the Karachi lane', async () => {
    const cart = cartFor(pkAddress, {
      shippingMethod: { id: 'sm_1', shipping_option_id: 'so_karachi', amount: 0 },
    });
    const client = mockClient({
      cart,
      options: [karachiOption, pakistanOption],
      methods: [bankMethod, codMethod],
    });

    const result = await placeOrderFlow({
      client,
      cartId: cart.id,
      paymentProviderId: 'pp_cod_manual',
    });

    assert.equal(result.ok, true);
    assert.ok(
      client.calls.some(
        (call) => call[0] === 'createPaymentSession' && call[2] === 'pp_cod_manual',
      ),
    );
  });

  test('a UK cart with an unpriced lane is blocked before any payment or completion', async () => {
    const cart = cartFor(ukAddress, {
      regionId: 'reg_uk',
      shippingMethod: { id: 'sm_1', shipping_option_id: 'so_uk', amount: 0 },
    });
    const client = mockClient({ cart, options: [ukOption], methods: [bankMethod] });

    const result = await placeOrderFlow({
      client,
      cartId: cart.id,
      paymentProviderId: 'pp_bank_transfer_manual',
    });

    assert.equal(result.ok, false);
    assert.equal(result.code, 'shipping_unpriced');
    assert.match(result.message, /quoted on request/i);

    const names = client.calls.map((call) => call[0]);
    assert.equal(names.includes('createPaymentCollection'), false);
    assert.equal(names.includes('createPaymentSession'), false);
    assert.equal(names.includes('completeCart'), false);
  });

  test('a UK cart cannot use Cash on Delivery even if a caller asks for it', async () => {
    const cart = cartFor(ukAddress, {
      regionId: 'reg_uk',
      shippingMethod: { id: 'sm_1', shipping_option_id: 'so_uk', amount: 500 },
    });
    const client = mockClient({
      cart,
      // A price was published later; the UK region still only lists bank transfer.
      options: [{ ...ukOption, amount: 500, data: { unpriced: false } }],
      methods: [bankMethod],
    });

    const result = await placeOrderFlow({
      client,
      cartId: cart.id,
      paymentProviderId: 'pp_cod_manual',
    });

    assert.equal(result.ok, false);
    assert.equal(result.code, 'payment_missing');
    assert.equal(client.calls.some((call) => call[0] === 'completeCart'), false);
  });

  test('a store refusal at completion is reported, never a silent success', async () => {
    const cart = cartFor(pkAddress, {
      shippingMethod: { id: 'sm_1', shipping_option_id: 'so_pakistan', amount: 500 },
    });
    const client = mockClient({
      cart,
      options: [pakistanOption],
      methods: [bankMethod],
      completion: {
        type: 'cart',
        cart,
        error: { message: 'Cash on Delivery is only available for delivery in Karachi.' },
      },
    });

    const result = await placeOrderFlow({
      client,
      cartId: cart.id,
      paymentProviderId: 'pp_bank_transfer_manual',
    });

    assert.equal(result.ok, false);
    assert.equal(result.code, 'complete_failed');
    assert.equal(result.message, 'Cash on Delivery is only available for delivery in Karachi.');
  });

  test('a backend error becomes a readable failure', async () => {
    const cart = cartFor(pkAddress, {
      shippingMethod: { id: 'sm_1', shipping_option_id: 'so_pakistan', amount: 500 },
    });
    const client = mockClient({ cart, failOn: 'listShippingOptions' });

    const result = await placeOrderFlow({
      client,
      cartId: cart.id,
      paymentProviderId: 'pp_bank_transfer_manual',
    });

    assert.equal(result.ok, false);
    assert.equal(result.code, 'store_error');
    assert.match(result.message, /backend suspended/);
  });

  test('an empty cart is blocked with the empty-bag message', async () => {
    const client = mockClient({ cart: null });

    const result = await placeOrderFlow({
      client,
      cartId: null,
      paymentProviderId: 'pp_bank_transfer_manual',
    });

    assert.equal(result.ok, false);
    assert.equal(result.code, 'cart_missing');
    assert.equal(result.message, CHECKOUT_MESSAGES.cartEmpty);
  });
});

/* -------------------------------------------------------------------------- */
/* Saving the address across a country change                                 */
/* -------------------------------------------------------------------------- */

describe('saving the checkout address', () => {
  const regionCountry = { reg_pk: 'pk', reg_uk: 'gb' };

  /**
   * A store client whose update-cart call follows the store's own rule: when
   * the cart moves to a region that covers one country, the shipping address
   * becomes only that country code, whatever address the same call carried
   * (Medusa core-flows update-cart workflow).
   */
  function storeCart({ cart }) {
    const stored = structuredClone(cart);
    const calls = [];

    return {
      calls,
      stored,
      getCart: async (cartId) => {
        calls.push(['getCart', cartId]);
        return structuredClone(stored);
      },
      updateCart: async (cartId, patch) => {
        calls.push(['updateCart', cartId, patch]);
        const regionIsNew = Boolean(patch.region_id && patch.region_id !== stored.region_id);
        Object.assign(stored, structuredClone(patch));
        if (regionIsNew && regionCountry[stored.region_id]) {
          stored.shipping_address = { country_code: regionCountry[stored.region_id] };
        }
        return structuredClone(stored);
      },
    };
  }

  test('a country change keeps the full new address instead of only the country code', async () => {
    const client = storeCart({ cart: cartFor(validateCheckoutAddress(pkAddress).address) });
    const address = validateCheckoutAddress(ukAddress).address;

    await saveAddressFlow({
      client,
      cartId: 'cart_1',
      regionId: 'reg_uk',
      email: 'james@example.com',
      address,
    });

    assert.equal(client.stored.region_id, 'reg_uk');
    assert.deepEqual(client.stored.shipping_address, address);
    assert.deepEqual(client.stored.billing_address, address);

    const updates = client.calls.filter(([name]) => name === 'updateCart');
    assert.equal(updates.length, 2);
    assert.deepEqual(updates[0][2], { region_id: 'reg_uk' });
  });

  test('an address in the cart\'s current region is saved in one update', async () => {
    const client = storeCart({ cart: cartFor(validateCheckoutAddress(pkAddress).address) });
    const address = validateCheckoutAddress(lahoreAddress).address;

    await saveAddressFlow({
      client,
      cartId: 'cart_1',
      regionId: 'reg_pk',
      email: 'ayesha@example.com',
      address,
    });

    assert.deepEqual(client.stored.shipping_address, address);
    assert.equal(client.calls.filter(([name]) => name === 'updateCart').length, 1);
  });
});

/* -------------------------------------------------------------------------- */
/* Cart links and the confirmation hand-off                                   */
/* -------------------------------------------------------------------------- */

describe('cart item links', () => {
  test('a sized line links to its product by handle, not by the variant SKU', () => {
    const cart = cartFor(pkAddress);
    cart.items[0].product_handle = 'st-sc26-051';
    const [item] = cartView(cart).items;
    assert.equal(item.href, '/shop/st-sc26-051');
  });
});

describe('confirmation payment hand-off', () => {
  const codOrder = {
    id: 'order_1',
    display_id: 1042,
    total: 6500,
    currency_code: 'pkr',
    payment_collections: [{ payment_sessions: [{ provider_id: 'pp_cod_manual' }] }],
  };

  test('a COD order stays COD when the store method list could not be read', () => {
    assert.equal(isCashOnDelivery({ order: codOrder, method: null, instructions: null }), true);
    assert.equal(
      isCashOnDelivery({
        order: { ...codOrder, payment_collections: [] },
        method: null,
        instructions: { method: 'cod' },
      }),
      true,
    );
    const message = orderWhatsAppMessage({ order: codOrder, cashOnDelivery: true });
    assert.match(message, /Cash on Delivery/);
    assert.doesNotMatch(message, /bank transfer/i);
  });

  test('a bank-transfer order is not mistaken for COD', () => {
    const bankOrder = {
      ...codOrder,
      payment_collections: [{ payment_sessions: [{ provider_id: 'pp_bank_transfer_manual' }] }],
    };
    assert.equal(isCashOnDelivery({ order: bankOrder, method: null, instructions: null }), false);
    assert.equal(isCashOnDelivery({ order: bankOrder, method: bankMethod }), false);
    assert.match(orderWhatsAppMessage({ order: bankOrder, cashOnDelivery: false }), /bank transfer/);
  });
});
