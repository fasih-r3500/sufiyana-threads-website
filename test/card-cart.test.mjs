import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, test } from 'node:test';

import {
  addCardItemToCart,
  cardAddButtonState,
  cardSizeChoices,
  initialCardSize,
  variantIdForCardSize,
} from '../lib/card-cart.js';
import { catalogFromStore } from '../lib/store.js';

const fixture = JSON.parse(
  await readFile(new URL('../data/fixtures/catalog.json', import.meta.url), 'utf8'),
);
const catalog = catalogFromStore(fixture);

function bySku(sku) {
  const product = catalog.products.find((entry) => entry.sku === sku);
  assert.ok(product, `fixture product ${sku}`);
  return product;
}

describe('card size choices (captain: add to cart on hover with a size choice where the product has sizes)', () => {
  test('a multi-size card offers every listed size mapped to its own store variant', () => {
    const product = bySku('ST-SC26-051');
    const choices = cardSizeChoices(product);

    assert.deepEqual(choices, [
      { size: 'S', variantId: 'variant_fixture_01_s' },
      { size: 'M', variantId: 'variant_fixture_01_m' },
      { size: 'L', variantId: 'variant_fixture_01_l' },
    ]);
    assert.equal(initialCardSize(product, choices), null);
    for (const choice of choices) {
      assert.equal(variantIdForCardSize(choices, choice.size), choice.variantId);
    }
  });

  test('a listed size without a store variant stays disabled instead of guessing one', () => {
    const product = bySku('ST-SC26-048');
    const choices = cardSizeChoices(product);

    assert.deepEqual(choices, [
      { size: 'S', variantId: 'variant_fixture_02_s' },
      { size: 'M', variantId: 'variant_fixture_02_m' },
      { size: 'L', variantId: null },
    ]);
    assert.equal(variantIdForCardSize(choices, 'L'), null);
    assert.deepEqual(
      cardAddButtonState({ product, choices, selectedSize: 'L' }),
      { label: 'Unavailable', disabled: true },
    );
  });

  test('a one-size piece preselects its only size and adds directly', () => {
    const product = bySku('ST-AC26-005');
    const choices = cardSizeChoices(product);

    assert.deepEqual(choices, [{ size: 'FREESIZE', variantId: 'variant_fixture_07_freesize' }]);
    const selectedSize = initialCardSize(product, choices);
    assert.equal(selectedSize, 'FREESIZE');
    assert.equal(variantIdForCardSize(choices, selectedSize), 'variant_fixture_07_freesize');
    assert.deepEqual(cardAddButtonState({ product, choices, selectedSize }), {
      label: 'Add to cart',
      disabled: false,
    });
  });
});

describe('card quick-add button states', () => {
  test('a sold-out card keeps its control disabled', () => {
    const product = bySku('ST-SC26-044');
    const choices = cardSizeChoices(product);

    assert.equal(product.soldOut, true);
    assert.deepEqual(cardAddButtonState({ product, choices }), {
      label: 'Sold out',
      disabled: true,
    });
  });

  test('a made-to-order card stays orderable once a size is chosen', () => {
    const product = bySku('ST-MD-017');
    const choices = cardSizeChoices(product);

    assert.equal(product.madeToOrder, true);
    assert.equal(product.soldOut, false);
    assert.deepEqual(cardAddButtonState({ product, choices }), {
      label: 'Add to cart',
      disabled: false,
    });
    assert.deepEqual(cardAddButtonState({ product, choices, selectedSize: 'M' }), {
      label: 'Add to cart',
      disabled: false,
    });
  });

  test('the control disables itself while an add is in flight', () => {
    const product = bySku('ST-SC26-051');
    const choices = cardSizeChoices(product);

    assert.deepEqual(
      cardAddButtonState({ product, choices, selectedSize: 'S', status: 'adding' }),
      { label: 'Adding…', disabled: true },
    );
  });
});

describe('card quick-add sends the chosen variant to the cart (captain: add to cart button on each product)', () => {
  test('a successful add sends quantity 1 for the chosen variant and opens the bag', async () => {
    const product = bySku('ST-SC26-051');
    const choices = cardSizeChoices(product);
    const variantId = variantIdForCardSize(choices, 'M');
    const calls = [];
    let opened = 0;

    const result = await addCardItemToCart({
      variantId,
      addItem: async (input) => {
        calls.push(input);
        return { ok: true, cart: { id: 'cart_1', items: [] } };
      },
      openCart: () => {
        opened += 1;
      },
    });

    assert.deepEqual(calls, [{ variantId: 'variant_fixture_01_m', quantity: 1 }]);
    assert.equal(opened, 1);
    assert.deepEqual(result, { ok: true, status: 'added', message: 'Added to your bag.' });
  });

  test('a store refusal is shown as an error and never opens the bag', async () => {
    const calls = [];
    let opened = 0;
    const storeError =
      'The shop is not connected right now. Please try again in a moment, or message us on WhatsApp.';

    const result = await addCardItemToCart({
      variantId: 'variant_fixture_01_m',
      addItem: async (input) => {
        calls.push(input);
        return { ok: false, error: storeError };
      },
      openCart: () => {
        opened += 1;
      },
    });

    assert.deepEqual(calls, [{ variantId: 'variant_fixture_01_m', quantity: 1 }]);
    assert.equal(opened, 0);
    assert.deepEqual(result, { ok: false, status: 'error', message: storeError });
  });

  test('a thrown store request becomes a visible error instead of a success', async () => {
    let opened = 0;
    const networkMessage = 'We could not reach the shop just now. Please try again in a moment.';

    const result = await addCardItemToCart({
      variantId: 'variant_fixture_07_freesize',
      addItem: async () => {
        throw new Error(networkMessage);
      },
      openCart: () => {
        opened += 1;
      },
    });

    assert.equal(opened, 0);
    assert.deepEqual(result, { ok: false, status: 'error', message: networkMessage });
  });

  test('no variant selected sends nothing and asks for a size', async () => {
    let calls = 0;
    let opened = 0;

    const result = await addCardItemToCart({
      variantId: null,
      addItem: async () => {
        calls += 1;
        return { ok: true };
      },
      openCart: () => {
        opened += 1;
      },
    });

    assert.equal(calls, 0);
    assert.equal(opened, 0);
    assert.deepEqual(result, {
      ok: false,
      status: 'idle',
      message: 'Choose a size before adding to the bag.',
    });
  });
});
