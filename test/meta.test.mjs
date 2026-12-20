import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  DEFAULT_META_PIXEL_ID,
  LEGACY_MARKETING_CONSENT_KEY,
  MARKETING_CONSENT_COOKIE,
  MARKETING_CONSENT_KEY,
  META_CURRENCY,
  META_PIXEL_SCRIPT_ID,
  META_PIXEL_SCRIPT_SRC,
  PURCHASE_STORAGE_PREFIX,
  addToCartPayload,
  contactPayload,
  effectiveUnitPrice,
  initiateCheckoutPayload,
  isPurchaseEventEligible,
  normalizeConsent,
  purchaseEventId,
  purchasePayload,
  purchaseStorageKey,
  viewContentPayload,
} from '../lib/meta/core.js';
import {
  buildPurchaseConversionEvent,
  conversionApiUrl,
  metaConversionsConfigured,
  metaPixelId,
  sendPurchaseConversion,
} from '../lib/meta/capi.js';
import { cartView } from '../lib/checkout/cart-view.js';
import { orderMetaEligibility, orderView } from '../lib/checkout/order-view.js';

// Intent: the brief asks for the Replit shop's pixel ID and events, read from
// its META_PIXEL.md, metaPixel.ts and deployed .replit configuration.
describe('Meta pixel identity and consent vocabulary', () => {
  test('uses the Replit shop pixel ID and SDK script', () => {
    assert.equal(DEFAULT_META_PIXEL_ID, '1032616793093296');
    assert.equal(META_PIXEL_SCRIPT_ID, 'sufiyana-meta-pixel-script');
    assert.equal(META_PIXEL_SCRIPT_SRC, 'https://connect.facebook.net/en_US/fbevents.js');
    assert.equal(META_CURRENCY, 'PKR');
  });

  test('stores consent under the Replit key and values while reading the new-site key', () => {
    assert.equal(MARKETING_CONSENT_KEY, 'sufiyana-marketing-consent');
    assert.equal(LEGACY_MARKETING_CONSENT_KEY, 'sufiyana:marketing-consent');
    assert.equal(MARKETING_CONSENT_COOKIE, 'sufiyana-marketing-consent');

    assert.equal(normalizeConsent('accepted'), 'accepted');
    assert.equal(normalizeConsent('declined'), 'declined');
    assert.equal(normalizeConsent('granted'), 'accepted');
    assert.equal(normalizeConsent('denied'), 'declined');
    assert.equal(normalizeConsent(''), 'unknown');
    assert.equal(normalizeConsent('maybe'), 'unknown');
    assert.equal(normalizeConsent(null), 'unknown');
  });
});

// Intent: brief "matching the Replit shop's pixel ID and events" and the
// Replit META_PIXEL.md event map.
describe('Meta event payloads match the Replit shop', () => {
  test('effective price uses a sale only when positive and lower than regular', () => {
    assert.equal(effectiveUnitPrice(6500, 5200), 5200);
    assert.equal(effectiveUnitPrice(6500, null), 6500);
    assert.equal(effectiveUnitPrice(6500, 0), 6500);
    assert.equal(effectiveUnitPrice(6500, 6500), 6500);
    assert.equal(effectiveUnitPrice(6500, 7000), 6500);
    assert.equal(effectiveUnitPrice(0, 5200), 0);
    assert.equal(effectiveUnitPrice(undefined, undefined), 0);
  });

  test('ViewContent carries product SKU, labels, sale price and PKR', () => {
    assert.deepEqual(
      viewContentPayload({
        sku: 'ST-SC26-051',
        name: 'Embroidered Lawn Suit',
        category: 'Suits',
        unitPrice: 5200,
      }),
      {
        content_ids: ['ST-SC26-051'],
        content_type: 'product',
        content_name: 'Embroidered Lawn Suit',
        content_category: 'Suits',
        value: 5200,
        currency: 'PKR',
      },
    );

    assert.deepEqual(viewContentPayload({ sku: 'ST-SC26-051', unitPrice: 6500 }), {
      content_ids: ['ST-SC26-051'],
      content_type: 'product',
      value: 6500,
      currency: 'PKR',
    });
  });

  test('AddToCart carries quantity, item_price, value times quantity and PKR', () => {
    assert.deepEqual(
      addToCartPayload({
        sku: 'ST-SC26-051',
        name: 'Embroidered Lawn Suit',
        category: 'Suits',
        quantity: 2,
        unitPrice: 5200,
      }),
      {
        content_ids: ['ST-SC26-051'],
        content_type: 'product',
        contents: [{ id: 'ST-SC26-051', quantity: 2, item_price: 5200 }],
        content_name: 'Embroidered Lawn Suit',
        content_category: 'Suits',
        value: 10400,
        currency: 'PKR',
      },
    );

    const odd = addToCartPayload({ sku: 'ST-A', quantity: 2.9, unitPrice: 1500 });
    assert.deepEqual(odd.contents, [{ id: 'ST-A', quantity: 2, item_price: 1500 }]);
    assert.equal(odd.value, 3000);

    const missing = addToCartPayload({ sku: 'ST-A', quantity: 0, unitPrice: -5 });
    assert.deepEqual(missing.contents, [{ id: 'ST-A', quantity: 1, item_price: 0 }]);
    assert.equal(missing.value, 0);
  });

  test('InitiateCheckout sums contents and num_items, and skips an empty bag', () => {
    assert.deepEqual(
      initiateCheckoutPayload([
        { sku: 'ST-A', quantity: 2, unitPrice: 3000 },
        { sku: 'ST-B', quantity: 1, unitPrice: 1500 },
      ]),
      {
        content_ids: ['ST-A', 'ST-B'],
        content_type: 'product',
        contents: [
          { id: 'ST-A', quantity: 2, item_price: 3000 },
          { id: 'ST-B', quantity: 1, item_price: 1500 },
        ],
        num_items: 3,
        value: 7500,
        currency: 'PKR',
      },
    );
    assert.equal(initiateCheckoutPayload([]), null);
  });

  test('Contact sends only the anonymous placement label', () => {
    for (const placement of [
      'product_question_whatsapp',
      'product_custom_order_whatsapp',
      'floating_whatsapp',
      'contact_form',
      'order_confirmation_whatsapp',
    ]) {
      assert.deepEqual(contactPayload(placement), { content_name: placement });
    }
    assert.equal(contactPayload(''), null);
  });

  test('Purchase carries order SKUs, contents, order total and the order event ID', () => {
    assert.deepEqual(
      purchasePayload({
        orderId: 'ord_123',
        items: [
          { sku: 'ST-SC26-051', quantity: 1, unitPrice: 6500 },
          { sku: 'ST-SC26-052', quantity: 2, unitPrice: 2500 },
        ],
        value: 12200,
        currency: 'pkr',
      }),
      {
        content_ids: ['ST-SC26-051', 'ST-SC26-052'],
        content_type: 'product',
        contents: [
          { id: 'ST-SC26-051', quantity: 1, item_price: 6500 },
          { id: 'ST-SC26-052', quantity: 2, item_price: 2500 },
        ],
        num_items: 3,
        value: 12200,
        currency: 'PKR',
      },
    );

    assert.equal(purchaseEventId('ord_123'), 'order-ord_123');
    assert.equal(purchaseStorageKey('ord_123'), `${PURCHASE_STORAGE_PREFIX}ord_123`);
    assert.equal(purchaseStorageKey('ord_123'), 'sufiyana-meta-purchase:ord_123');
    assert.equal(purchaseEventId(''), null);
    assert.equal(purchasePayload({ orderId: '', items: [], value: 0 }), null);
    assert.equal(purchasePayload({ orderId: 'ord_123', items: [], value: 0 }), null);
  });
});

// Intent: Replit stored product-level SKUs in content_ids while Medusa cart and
// order lines carry only the variant SKU.
describe('Meta product-level SKU derivation', () => {
  test('strips the trailing size from a variant SKU using the variant title', () => {
    assert.deepEqual(
      cartView({
        currency_code: 'pkr',
        items: [
          {
            id: 'line_1',
            product_title: 'Embroidered Lawn Suit',
            variant_title: 'M',
            variant_sku: 'ST-SC26-051-M',
            quantity: 1,
            unit_price: 6500,
            total: 6500,
          },
          {
            id: 'line_2',
            product_title: 'Silk Kurta',
            variant_title: 'Free Size',
            variant_sku: 'ST-SC26-077-FREESIZE',
            quantity: 1,
            unit_price: 4200,
            total: 4200,
          },
        ],
      }).items.map((item) => item.productSku),
      ['ST-SC26-051', 'ST-SC26-077'],
    );
  });

  test('order lines derive the same product SKU, including from the variant relation', () => {
    const view = orderView({
      id: 'ord_123',
      currency_code: 'pkr',
      total: 6500,
      items: [
        {
          id: 'line_1',
          product_title: 'Embroidered Lawn Suit',
          variant_title: 'L',
          variant_sku: 'ST-SC26-051-L',
          quantity: 1,
          unit_price: 6500,
          total: 6500,
        },
        {
          id: 'line_2',
          product_title: 'Silk Kurta',
          variant: { title: 'S', sku: 'ST-SC26-052-S' },
          quantity: 1,
          unit_price: 3000,
          total: 3000,
        },
      ],
    });
    assert.deepEqual(
      view.items.map((item) => item.productSku),
      ['ST-SC26-051', 'ST-SC26-052'],
    );
  });
});

// Intent: Replit's Meta Purchase timing memo counts COD and bank transfer when
// placed, counts card orders only when paid, and never counts failed orders.
describe('Purchase event eligibility', () => {
  test('manual orders count while pending; card orders only when paid; failures never', () => {
    assert.equal(isPurchaseEventEligible('cod', 'pending'), true);
    assert.equal(isPurchaseEventEligible('bank_transfer', 'pending'), true);
    assert.equal(isPurchaseEventEligible('cod', 'authorized'), true);
    assert.equal(isPurchaseEventEligible('bank_transfer', 'authorized'), true);
    assert.equal(isPurchaseEventEligible('stripe', 'pending'), false);
    assert.equal(isPurchaseEventEligible('stripe', 'authorized'), false);
    assert.equal(isPurchaseEventEligible('stripe', 'paid'), true);
    assert.equal(isPurchaseEventEligible('stripe', 'captured'), true);
    assert.equal(isPurchaseEventEligible('cod', 'failed'), false);
    assert.equal(isPurchaseEventEligible('bank_transfer', 'canceled'), false);
    assert.equal(isPurchaseEventEligible(null, 'pending'), false);
  });

  test('order eligibility reads the provider or method and maps Medusa statuses', () => {
    const providerOrder = (providerId, extra = {}) => ({
      id: 'ord_123',
      status: 'pending',
      payment_collections: [{ payment_sessions: [{ provider_id: providerId }] }],
      ...extra,
    });

    assert.deepEqual(orderMetaEligibility({ order: providerOrder('pp_cod_manual') }), {
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      eligible: true,
    });
    assert.deepEqual(orderMetaEligibility({ order: providerOrder('pp_bank_transfer_manual') }), {
      paymentMethod: 'bank_transfer',
      paymentStatus: 'pending',
      eligible: true,
    });
    assert.deepEqual(orderMetaEligibility({ order: providerOrder('pp_stripe_stripe') }), {
      paymentMethod: 'stripe',
      paymentStatus: 'pending',
      eligible: false,
    });
    assert.deepEqual(
      orderMetaEligibility({
        order: providerOrder('pp_stripe_stripe', { payment_status: 'captured' }),
      }),
      { paymentMethod: 'stripe', paymentStatus: 'paid', eligible: true },
    );
    assert.deepEqual(
      orderMetaEligibility({
        order: providerOrder('pp_cod_manual', { status: 'canceled', payment_status: 'authorized' }),
      }),
      { paymentMethod: 'cod', paymentStatus: 'failed', eligible: false },
    );
    assert.deepEqual(
      orderMetaEligibility({
        order: providerOrder('pp_bank_transfer_manual', { payment_status: 'awaiting' }),
      }),
      { paymentMethod: 'bank_transfer', paymentStatus: 'pending', eligible: true },
    );
    assert.deepEqual(
      orderMetaEligibility({
        order: { id: 'ord_123', status: 'pending' },
        method: { provider_id: 'manual_unknown', method: null, label: 'Cash on Delivery' },
      }),
      { paymentMethod: 'cod', paymentStatus: 'pending', eligible: true },
    );
  });
});

// Intent: task goal adds a server Conversions API Purchase that shares the
// browser Purchase event ID and carries no customer PII; brief keeps the token
// in Secrets and out of the repository.
describe('Conversions API Purchase payload and sender', () => {
  const items = [
    { sku: 'ST-SC26-051', quantity: 1, unitPrice: 6500 },
    { sku: 'ST-SC26-052', quantity: 2, unitPrice: 2500 },
  ];
  const userData = {
    clientIp: '203.0.113.9',
    clientUserAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:141.0) Gecko/20100101 Firefox/141.0',
    fbp: 'fb.1.1767225600000.1234567890',
    fbc: 'fb.1.1767225600000.abcdef',
  };

  test('builds the Purchase event with the browser event ID and anonymous user data', () => {
    assert.deepEqual(
      buildPurchaseConversionEvent({
        orderId: 'ord_123',
        items,
        value: 12200,
        currency: 'pkr',
        eventSourceUrl: 'https://sufiyanathreads.com/checkout/confirmation',
        eventTime: 1767225600,
        userData: {
          ...userData,
          email: 'buyer@example.com',
          phone: '+92 300 1234567',
          firstName: 'Ayesha',
        },
      }),
      {
        event_name: 'Purchase',
        event_time: 1767225600,
        event_id: 'order-ord_123',
        action_source: 'website',
        event_source_url: 'https://sufiyanathreads.com/checkout/confirmation',
        user_data: {
          client_ip_address: '203.0.113.9',
          client_user_agent: 'Mozilla/5.0 (X11; Linux x86_64; rv:141.0) Gecko/20100101 Firefox/141.0',
          fbp: 'fb.1.1767225600000.1234567890',
          fbc: 'fb.1.1767225600000.abcdef',
        },
        custom_data: {
          content_ids: ['ST-SC26-051', 'ST-SC26-052'],
          content_type: 'product',
          contents: [
            { id: 'ST-SC26-051', quantity: 1, item_price: 6500 },
            { id: 'ST-SC26-052', quantity: 2, item_price: 2500 },
          ],
          num_items: 3,
          value: 12200,
          currency: 'PKR',
        },
      },
    );
  });

  test('returns null for an empty order and never puts customer fields in user_data', () => {
    assert.equal(buildPurchaseConversionEvent({ orderId: '', items, value: 0 }), null);
    assert.equal(buildPurchaseConversionEvent({ orderId: 'ord_123', items: [], value: 0 }), null);

    const event = buildPurchaseConversionEvent({
      orderId: 'ord_123',
      items,
      value: 12200,
      userData: {
        email: 'buyer@example.com',
        phone: '+92 300 1234567',
        name: 'Ayesha',
        address: 'Karachi',
        notes: 'Leave at gate',
      },
    });
    assert.deepEqual(event.user_data, {});
    assert.deepEqual(Object.keys(event.custom_data).sort(), [
      'content_ids',
      'content_type',
      'contents',
      'currency',
      'num_items',
      'value',
    ]);
  });

  test('uses the Replit pixel path on the Graph host unless a base is configured', () => {
    assert.equal(
      conversionApiUrl({
        pixelId: '1032616793093296',
        apiBase: '',
        apiVersion: '',
      }),
      'https://graph.facebook.com/v23.0/1032616793093296/events',
    );
    assert.equal(
      conversionApiUrl({
        pixelId: '1032616793093296',
        apiBase: 'http://127.0.0.1:9911/',
        apiVersion: 'v23.0',
      }),
      'http://127.0.0.1:9911/v23.0/1032616793093296/events',
    );
  });

  test('pixel ID defaults to the shop pixel and token configuration is explicit', () => {
    assert.equal(metaPixelId({}), '1032616793093296');
    assert.equal(metaPixelId({ NEXT_PUBLIC_META_PIXEL_ID: '  ' }), '1032616793093296');
    assert.equal(metaPixelId({ NEXT_PUBLIC_META_PIXEL_ID: '999' }), '999');
    assert.equal(metaConversionsConfigured({}), false);
    assert.equal(metaConversionsConfigured({ META_CONVERSIONS_API_TOKEN: '   ' }), false);
    assert.equal(metaConversionsConfigured({ META_CONVERSIONS_API_TOKEN: 'test-token' }), true);
  });

  test('posts one Purchase with the token only in the body and no PII', async () => {
    const calls = [];
    const fetchImpl = async (url, options) => {
      calls.push({ url, options });
      return { ok: true, status: 200 };
    };
    const env = {
      NEXT_PUBLIC_META_PIXEL_ID: '1032616793093296',
      META_CONVERSIONS_API_TOKEN: 'test-token-not-real',
      META_GRAPH_API_BASE: 'http://127.0.0.1:9911',
      META_GRAPH_API_VERSION: 'v23.0',
    };

    const result = await sendPurchaseConversion({
      orderId: 'ord_123',
      items,
      value: 12200,
      currency: 'pkr',
      eventSourceUrl: 'https://sufiyanathreads.com/checkout/confirmation',
      userData,
      fetchImpl,
      env,
      now: 1767225600123,
    });

    assert.deepEqual(result, { ok: true, status: 200 });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'http://127.0.0.1:9911/v23.0/1032616793093296/events');
    assert.equal(calls[0].options.method, 'POST');
    assert.deepEqual(calls[0].options.headers, { 'content-type': 'application/json' });
    assert.equal(calls[0].url.includes('test-token-not-real'), false);
    assert.equal(JSON.stringify(calls[0].options.headers).includes('test-token-not-real'), false);

    const body = JSON.parse(calls[0].options.body);
    assert.deepEqual(Object.keys(body).sort(), ['access_token', 'data']);
    assert.equal(body.access_token, 'test-token-not-real');
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.data[0], {
      event_name: 'Purchase',
      event_time: 1767225600,
      event_id: 'order-ord_123',
      action_source: 'website',
      event_source_url: 'https://sufiyanathreads.com/checkout/confirmation',
      user_data: {
        client_ip_address: '203.0.113.9',
        client_user_agent: userData.clientUserAgent,
        fbp: userData.fbp,
        fbc: userData.fbc,
      },
      custom_data: {
        content_ids: ['ST-SC26-051', 'ST-SC26-052'],
        content_type: 'product',
        contents: [
          { id: 'ST-SC26-051', quantity: 1, item_price: 6500 },
          { id: 'ST-SC26-052', quantity: 2, item_price: 2500 },
        ],
        num_items: 3,
        value: 12200,
        currency: 'PKR',
      },
    });
  });

  test('skips without a token or items, and reports a failed endpoint without throwing', async () => {
    let called = false;
    const neverCalled = async () => {
      called = true;
      return { ok: true, status: 200 };
    };

    assert.deepEqual(
      await sendPurchaseConversion({
        orderId: 'ord_123',
        items,
        value: 12200,
        env: { NEXT_PUBLIC_META_PIXEL_ID: '1032616793093296' },
        fetchImpl: neverCalled,
      }),
      { ok: false, skipped: 'not_configured' },
    );
    assert.equal(called, false);

    assert.deepEqual(
      await sendPurchaseConversion({
        orderId: 'ord_123',
        items: [],
        value: 12200,
        env: { META_CONVERSIONS_API_TOKEN: 'test-token-not-real' },
        fetchImpl: neverCalled,
      }),
      { ok: false, skipped: 'empty_event' },
    );
    assert.equal(called, false);

    const failedResponse = await sendPurchaseConversion({
      orderId: 'ord_123',
      items,
      value: 12200,
      env: { META_CONVERSIONS_API_TOKEN: 'test-token-not-real' },
      fetchImpl: async () => ({ ok: false, status: 500 }),
    });
    assert.deepEqual(failedResponse, { ok: false, status: 500 });

    const networkFailure = await sendPurchaseConversion({
      orderId: 'ord_123',
      items,
      value: 12200,
      env: { META_CONVERSIONS_API_TOKEN: 'test-token-not-real' },
      fetchImpl: async () => {
        throw new Error('stub endpoint down');
      },
    });
    assert.deepEqual(networkFailure, { ok: false, error: 'Error' });
  });
});
