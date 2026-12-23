// Intent: ST-78 finding 5 and the captain's brief ask for the Turnstile check
// to guard placeOrderAction on the server, and for the checkout to show the
// ST-112 open-order cap refusal with its code and wording intact.

import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { afterEach, beforeEach, describe, test } from 'node:test';

const fakeCartService =
  'data:text/javascript,' +
  encodeURIComponent(`
    globalThis.__placeOrderCalls = [];
    export async function placeOrder(providerId) {
      globalThis.__placeOrderCalls.push(providerId);
      return globalThis.__placeOrderResult ?? { ok: true, order: { id: 'order_1' } };
    }
    export async function addItemToBag() { return { ok: true }; }
    export async function changeItemQuantity() { return { ok: true }; }
    export async function chooseShippingOption() { return { ok: true }; }
    export async function readDrawerState() { return { ok: true }; }
    export async function removeItemFromBag() { return { ok: true }; }
    export async function saveCheckoutAddress() { return { ok: true }; }
  `);

const fakeNavigation =
  'data:text/javascript,' +
  encodeURIComponent(`
    export function redirect(path) {
      globalThis.__redirectPath = path;
    }
  `);

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === './cart-service' && context.parentURL?.includes('/lib/checkout/actions.js')) {
      return { url: fakeCartService, shortCircuit: true };
    }
    if (specifier === 'next/navigation') {
      return { url: fakeNavigation, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const { placeOrderAction } = await import('../lib/checkout/actions.js');
const { TURNSTILE_MESSAGES, TURNSTILE_TOKEN_FIELD, TURNSTILE_UNAVAILABLE_FIELD } =
  await import('../lib/checkout/turnstile.js');

const CAP_MESSAGE =
  'You have reached the limit of 5 open unpaid orders. Please pay or cancel one of them before placing another order, or contact us on WhatsApp and we will help.';

function formData(fields) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return form;
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('placeOrderAction bot check and cap display contract', () => {
  const originalFetch = globalThis.fetch;
  const originalSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const originalSecret = process.env.TURNSTILE_SECRET_KEY;
  const originalWarn = console.warn;

  beforeEach(() => {
    globalThis.__placeOrderCalls = [];
    globalThis.__placeOrderResult = undefined;
    globalThis.__redirectPath = undefined;
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = 'test-site-key';
    process.env.TURNSTILE_SECRET_KEY = 'test-secret';
    console.warn = () => {};
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    console.warn = originalWarn;
    if (originalSiteKey === undefined) delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    else process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = originalSiteKey;
    if (originalSecret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
    else process.env.TURNSTILE_SECRET_KEY = originalSecret;
  });

  test('a rejected Turnstile token stops Place order before the store is called', async () => {
    globalThis.fetch = async () =>
      jsonResponse({ success: false, 'error-codes': ['invalid-input-response'] });

    const state = await placeOrderAction(
      {},
      formData({ provider_id: 'pp_bank_transfer_manual', [TURNSTILE_TOKEN_FIELD]: 'bad' }),
    );

    assert.deepEqual(state, {
      error: TURNSTILE_MESSAGES.botCheckFailed,
      code: 'bot_check_failed',
    });
    assert.deepEqual(globalThis.__placeOrderCalls, []);
    assert.equal(globalThis.__redirectPath, undefined);
  });

  test('a missing token with no unavailable marker is refused before the store', async () => {
    let fetched = false;
    globalThis.fetch = async () => {
      fetched = true;
      return jsonResponse({ success: true });
    };

    const state = await placeOrderAction(
      {},
      formData({ provider_id: 'pp_bank_transfer_manual' }),
    );
    assert.equal(state.code, 'bot_check_failed');
    assert.equal(fetched, false);
    assert.deepEqual(globalThis.__placeOrderCalls, []);
  });

  test('a valid token lets Place order continue to the store and confirmation', async () => {
    let sentResponse = null;
    globalThis.fetch = async (url, options) => {
      sentResponse = new URLSearchParams(options.body).get('response');
      return jsonResponse({ success: true, action: 'place_order' });
    };

    const state = await placeOrderAction(
      {},
      formData({ provider_id: 'pp_bank_transfer_manual', [TURNSTILE_TOKEN_FIELD]: 'good-token' }),
    );

    assert.equal(state, undefined);
    assert.equal(sentResponse, 'good-token');
    assert.deepEqual(globalThis.__placeOrderCalls, ['pp_bank_transfer_manual']);
    assert.equal(globalThis.__redirectPath, '/checkout/confirmation');
  });

  test('a Cloudflare outage still reaches the store and logs the skip', async () => {
    const warnings = [];
    console.warn = (...args) => warnings.push(args);
    globalThis.fetch = async () => {
      throw new Error('cloudflare unreachable');
    };

    await placeOrderAction(
      {},
      formData({ provider_id: 'pp_bank_transfer_manual', [TURNSTILE_TOKEN_FIELD]: 'token-1' }),
    );

    assert.deepEqual(globalThis.__placeOrderCalls, ['pp_bank_transfer_manual']);
    assert.equal(globalThis.__redirectPath, '/checkout/confirmation');
    assert.equal(warnings.length, 1);
    assert.match(String(warnings[0][1]), /verify_error/);
  });

  test('a widget that could not load still reaches the store', async () => {
    let fetched = false;
    globalThis.fetch = async () => {
      fetched = true;
      return jsonResponse({ success: true });
    };

    await placeOrderAction(
      {},
      formData({
        provider_id: 'pp_bank_transfer_manual',
        [TURNSTILE_UNAVAILABLE_FIELD]: '1',
      }),
    );

    assert.equal(fetched, false);
    assert.deepEqual(globalThis.__placeOrderCalls, ['pp_bank_transfer_manual']);
    assert.equal(globalThis.__redirectPath, '/checkout/confirmation');
  });

  test('the ST-112 cap refusal keeps code open_order_cap and its exact wording', async () => {
    globalThis.fetch = async () => jsonResponse({ success: true, action: 'place_order' });
    globalThis.__placeOrderResult = { ok: false, error: CAP_MESSAGE, code: 'open_order_cap' };

    const state = await placeOrderAction(
      {},
      formData({ provider_id: 'pp_bank_transfer_manual', [TURNSTILE_TOKEN_FIELD]: 'good-token' }),
    );

    assert.deepEqual(state, { error: CAP_MESSAGE, code: 'open_order_cap' });
    assert.equal(globalThis.__redirectPath, undefined);
  });
});

describe('ST-112 open_order_cap error parsing through the store client and flow', () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = {
    MEDUSA_BACKEND_URL: process.env.MEDUSA_BACKEND_URL,
    MEDUSA_PUBLISHABLE_KEY: process.env.MEDUSA_PUBLISHABLE_KEY,
    VERCEL_ENV: process.env.VERCEL_ENV,
  };
  const MESSAGES = {
    cap: CAP_MESSAGE,
    identity:
      'Please enter an email address or a phone number before placing an order so we can limit how many open unpaid orders one person can hold. Nothing has been charged.',
    busy:
      'Another order for this email or phone number is still being saved. Please wait a moment and try again. Nothing has been charged.',
  };

  afterEach(() => {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  test('StoreApiError keeps code open_order_cap and the backend message despite type not_allowed', async () => {
    process.env.MEDUSA_BACKEND_URL = 'https://store.test';
    process.env.MEDUSA_PUBLISHABLE_KEY = 'pk_test_dummy';
    delete process.env.VERCEL_ENV;
    const { createStoreClient, StoreApiError } = await import(
      '../lib/checkout/store-client.js?cap-parse'
    );

    for (const [name, message] of Object.entries(MESSAGES)) {
      globalThis.fetch = async () =>
        jsonResponse({ type: 'not_allowed', code: 'open_order_cap', message }, 400);
      const client = createStoreClient();
      await assert.rejects(
        () => client.completeCart('cart_1'),
        (error) => {
          assert.ok(error instanceof StoreApiError, name);
          assert.equal(error.status, 400, name);
          assert.equal(error.code, 'open_order_cap', name);
          assert.equal(error.message, message, name);
          return true;
        },
      );
    }
  });

  test('placeOrderFlow preserves open_order_cap for every ST-112 wording', async () => {
    const { placeOrderFlow } = await import('../lib/checkout/flow.js');
    const address = {
      first_name: 'Ayesha',
      last_name: 'Khan',
      phone: '+92 300 1234567',
      address_1: 'Flat 4, Sea View Apartments',
      city: 'Karachi',
      province: 'SD',
      country_code: 'pk',
    };
    const cart = {
      id: 'cart_1',
      region_id: 'reg_pk',
      currency_code: 'pkr',
      email: 'ayesha@example.com',
      items: [{ id: 'line_1', quantity: 1, unit_price: 6500, total: 6500 }],
      shipping_address: address,
      shipping_methods: [{ id: 'sm_1', shipping_option_id: 'so_karachi', amount: 0 }],
      item_total: 6500,
      shipping_total: 0,
      total: 6500,
    };
    for (const [name, message] of Object.entries(MESSAGES)) {
      const client = {
        getCart: async () => cart,
        listShippingOptions: async () => [
          {
            id: 'so_karachi',
            name: 'Delivery in Karachi',
            amount: 0,
            type: { code: 'karachi-delivery' },
          },
        ],
        listPaymentMethods: async () => [
          {
            method: 'bank_transfer',
            provider_id: 'pp_bank_transfer_manual',
            label: 'Bank transfer',
            delivery_restriction: null,
          },
        ],
        createPaymentCollection: async () => ({ id: 'paycol_1' }),
        createPaymentSession: async () => ({ session: { provider_id: 'pp_bank_transfer_manual' } }),
        completeCart: async () => {
          throw Object.assign(new Error(message), {
            name: 'StoreApiError',
            code: 'open_order_cap',
          });
        },
      };
      const result = await placeOrderFlow({
        client,
        cartId: 'cart_1',
        paymentProviderId: 'pp_bank_transfer_manual',
      });
      assert.equal(result.ok, false, name);
      assert.equal(result.code, 'open_order_cap', name);
      assert.equal(result.message, message, name);
    }
  });
});
