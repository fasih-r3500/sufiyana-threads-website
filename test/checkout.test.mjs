import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  PK_PROVINCES,
  citiesForProvince,
  validateCheckoutAddress,
  validateCheckoutContact,
} from '../lib/checkout/address.js';
import {
  CHECKOUT_MESSAGES,
  availablePaymentMethods,
  checkoutBlockers,
  shippingOptionView,
} from '../lib/checkout/lanes.js';
import { checkoutCountries, defaultRegion, regionForCountry } from '../lib/checkout/regions.js';
import { placeOrderFlow } from '../lib/checkout/flow.js';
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
  test('a Pakistani address needs a province and a city', () => {
    const complete = validateCheckoutAddress(pkAddress);
    assert.equal(complete.ok, true);
    assert.equal(complete.address.country_code, 'pk');
    assert.equal(complete.address.province, 'SD');
    assert.equal(complete.address.city, 'Karachi');

    const noProvince = validateCheckoutAddress({ ...pkAddress, province: '' });
    assert.equal(noProvince.ok, false);
    assert.match(noProvince.errors.province, /province/i);

    const noCity = validateCheckoutAddress({ ...pkAddress, city: '' });
    assert.equal(noCity.ok, false);
    assert.match(noCity.errors.city, /city/i);
  });

  test('Karachi is only valid with Sindh, because that is the store zone it matches', () => {
    const mismatched = validateCheckoutAddress({ ...pkAddress, province: 'PB' });
    assert.equal(mismatched.ok, false);
    assert.match(mismatched.errors.province, /Karachi is in Sindh/i);

    const sindh = validateCheckoutAddress({ ...pkAddress, province: 'SD', city: 'Karachi' });
    assert.equal(sindh.ok, true);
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

  test('the province list offers Karachi under Sindh and nowhere else', () => {
    const sindh = PK_PROVINCES.find((entry) => entry.code === 'SD');
    assert.ok(sindh.cities.includes('Karachi'));
    assert.equal(citiesForProvince('PB').includes('Karachi'), false);
    assert.deepEqual(citiesForProvince('unknown'), []);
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
      availablePaymentMethods([bankMethod, codMethod], renamedPakistan).map((m) => m.method),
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

  test('Cash on Delivery is only offered with the Karachi lane', () => {
    const karachiView = shippingOptionView(karachiOption);
    const pakistanView = shippingOptionView(pakistanOption);

    assert.deepEqual(
      availablePaymentMethods([bankMethod, codMethod], karachiView).map((method) => method.method),
      ['bank_transfer', 'cod'],
    );
    assert.deepEqual(
      availablePaymentMethods([bankMethod, codMethod], pakistanView).map((method) => method.method),
      ['bank_transfer'],
    );
    // The UK region's own list already has no COD; nothing is invented here.
    assert.deepEqual(
      availablePaymentMethods([bankMethod], shippingOptionView(ukOption)).map(
        (method) => method.method,
      ),
      ['bank_transfer'],
    );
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
