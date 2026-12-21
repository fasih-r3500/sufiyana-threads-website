// Intent: the shop's chosen product naming (a short design name over the
// description line, Urdu script style) shows each product's Medusa title as its
// name, with the subtitle line, the Urdu spelling and a code fallback while a
// title is still code-based.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, mock, test } from 'node:test';

import { catalogFromStore } from '../lib/store.js';
import { productLabel, productReference } from '../lib/display.js';
import { cartView } from '../lib/checkout/cart-view.js';
import { orderView } from '../lib/checkout/order-view.js';
import { addToCartPayload, viewContentPayload } from '../lib/meta/core.js';

const fixture = JSON.parse(
  await readFile(new URL('../data/fixtures/catalog.json', import.meta.url), 'utf8'),
);

const bySku = (catalog, sku) => catalog.products.find((product) => product.sku === sku);

function payloadWithProductTitle(sku, { title, subtitle, derived = false, urdu } = {}) {
  const payload = structuredClone(fixture);
  const product = payload.products.find((entry) => entry.metadata?.source_sku === sku);
  product.title = title;
  product.subtitle = subtitle;
  if (derived) product.metadata.title_is_derived = true;
  if (urdu === undefined) delete product.metadata.name_urdu;
  else product.metadata.name_urdu = urdu;
  return payload;
}

describe('product names from the store', () => {
  test('a renamed product shows its design name, subtitle line and Urdu spelling', () => {
    const product = bySku(catalogFromStore(fixture), 'ST-NB-001');

    assert.equal(product.name, 'Zaitoon');
    assert.equal(product.title, 'Zaitoon');
    assert.equal(product.subtitle, 'Olive green silk 3-piece suit');
    assert.equal(product.urdu, 'زیتون');
    assert.equal(product.codeBasedTitle, false);
    assert.equal(productLabel(product), 'Zaitoon, olive green silk 3-piece suit');
    assert.equal(productReference(product), 'Zaitoon, olive green silk 3-piece suit (SKU ST-NB-001)');
  });

  test('a product whose title still carries its SKU falls back to the code', () => {
    const payload = payloadWithProductTitle('ST-NB-001', {
      title: '2-Piece Suit ST-NB-001',
      subtitle: null,
      urdu: undefined,
    });
    const product = bySku(catalogFromStore(payload), 'ST-NB-001');

    assert.equal(product.name, 'ST-NB-001');
    assert.equal(product.title, 'ST-NB-001');
    assert.equal(product.subtitle, '');
    assert.equal(product.urdu, '');
    assert.equal(product.codeBasedTitle, true);
    assert.equal(productLabel(product), 'ST-NB-001');
    assert.equal(productReference(product), 'ST-NB-001');
  });

  test('the derived-title marker alone keeps the code fallback even with a plain title', () => {
    const payload = payloadWithProductTitle('ST-NB-001', {
      title: 'Zaitoon',
      subtitle: 'Olive green silk 3-piece suit',
      derived: true,
      urdu: 'زیتون',
    });
    const product = bySku(catalogFromStore(payload), 'ST-NB-001');

    assert.equal(product.name, 'ST-NB-001');
    assert.equal(product.codeBasedTitle, true);
  });

  test('the products query adds title and subtitle without dropping the default images, thumbnail and description', async () => {
    // Measured against the live Store API: Medusa's FieldParser replaces its
    // default product fields when `fields` contains any unmodified entry. Plain
    // `subtitle` dropped thumbnail, images and description; plain `title` did
    // the same. The `+` modifier adds a field and keeps the defaults.
    const payload = structuredClone(fixture);
    const stored = payload.products.find((entry) => entry.metadata?.source_sku === 'ST-NB-001');
    process.env.MEDUSA_BACKEND_URL = 'https://store.test';
    process.env.MEDUSA_PUBLISHABLE_KEY = 'pk_test_dummy';
    mock.method(globalThis, 'fetch', async (url) => {
      const { pathname, searchParams } = new URL(url);
      if (pathname === '/store/regions') {
        return { ok: true, status: 200, json: async () => ({ regions: fixture.regions }) };
      }
      if (pathname === '/store/collections') {
        return { ok: true, status: 200, json: async () => ({ collections: fixture.collections }) };
      }
      if (pathname === '/store/products') {
        // In a URL, `+title` arrives decoded as ` title`; Medusa's FieldParser
        // treats a leading space as the add modifier, so keep the raw entries.
        const fields = (searchParams.get('fields') ?? '').split(',').filter(Boolean);
        const replacesDefaults = fields.some((field) => !/^[+\-* ]/.test(field));
        const named = new Set(fields.map((field) => field.trim().replace(/^[+\-*]/, '')));
        const product = structuredClone(stored);
        if (replacesDefaults) {
          for (const field of ['title', 'subtitle', 'description', 'thumbnail', 'images']) {
            if (!named.has(field) && !named.has('*images')) delete product[field];
          }
        }
        return { ok: true, status: 200, json: async () => ({ products: [product], count: 1 }) };
      }
      throw new Error(`unexpected store request: ${pathname}`);
    });
    try {
      const { readStoreCatalog } = await import('../lib/store.js?live-title-field');
      const catalog = await readStoreCatalog();
      const product = bySku(catalog, 'ST-NB-001');

      assert.equal(product.name, 'Zaitoon');
      assert.equal(product.title, 'Zaitoon');
      assert.equal(product.subtitle, 'Olive green silk 3-piece suit');
      assert.equal(product.description, stored.description);
      assert.equal(product.thumbnail, stored.thumbnail);
      assert.deepEqual(product.images, stored.images.map((image) => image.url));
    } finally {
      mock.restoreAll();
      delete process.env.MEDUSA_BACKEND_URL;
      delete process.env.MEDUSA_PUBLISHABLE_KEY;
    }
  });
});

describe('bag and order line names', () => {
  const lineItem = {
    id: 'line_1',
    product_title: 'Zaitoon',
    product_subtitle: 'Olive green silk 3-piece suit',
    product_handle: 'st-nb-001',
    variant_title: 'FREESIZE',
    variant_sku: 'ST-NB-001-FREESIZE',
    quantity: 1,
    unit_price: 25500,
    total: 25500,
  };

  test('a cart line carries the name, product subtitle and size', () => {
    const [item] = cartView({ currency_code: 'pkr', items: [lineItem] }).items;

    assert.equal(item.title, 'Zaitoon');
    assert.equal(item.productSubtitle, 'Olive green silk 3-piece suit');
    assert.equal(item.size, 'FREESIZE');
    assert.equal(item.productSku, 'ST-NB-001');
  });

  test('an order line carries the name, product subtitle and size', () => {
    const [item] = orderView({ id: 'ord_1', currency_code: 'pkr', items: [lineItem] }).items;

    assert.equal(item.title, 'Zaitoon');
    assert.equal(item.productSubtitle, 'Olive green silk 3-piece suit');
    assert.equal(item.size, 'FREESIZE');
    assert.equal(item.productSku, 'ST-NB-001');
  });

  test('a code-based line title falls back to the product SKU and an older line has no subtitle', () => {
    const oldLine = {
      ...lineItem,
      product_title: '3-Piece Suit ST-NB-001',
      product_subtitle: null,
      variant_title: 'M',
      variant_sku: 'ST-NB-001-M',
    };

    const [cartItem] = cartView({ currency_code: 'pkr', items: [oldLine] }).items;
    const [orderItem] = orderView({ id: 'ord_1', currency_code: 'pkr', items: [oldLine] }).items;

    assert.equal(cartItem.title, 'ST-NB-001');
    assert.equal(cartItem.productSubtitle, '');
    assert.equal(cartItem.size, 'M');
    assert.equal(orderItem.title, 'ST-NB-001');
    assert.equal(orderItem.productSubtitle, '');
    assert.equal(orderItem.size, 'M');
  });
});

describe('Meta product names', () => {
  test('ViewContent and AddToCart send the name and subtitle as content_name', () => {
    const product = bySku(catalogFromStore(fixture), 'ST-NB-001');
    const name = productLabel(product);

    assert.equal(
      viewContentPayload({ sku: product.sku, name, category: product.category, unitPrice: 25500 })
        .content_name,
      'Zaitoon, olive green silk 3-piece suit',
    );
    assert.equal(
      addToCartPayload({
        sku: product.sku,
        name,
        category: product.category,
        quantity: 1,
        unitPrice: 25500,
      }).content_name,
      'Zaitoon, olive green silk 3-piece suit',
    );
  });
});
