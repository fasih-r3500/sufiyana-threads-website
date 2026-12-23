// The approved WhatsApp label plan: the line comes out by itself after 6 quiet seconds,
// waits 1.2 s after scrolling stops, and never covers a button or the way to pay.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { lineMayOpen } from '../lib/whatsapp-line.js';

// Read from the built Shop page in Firefox at 390 x 664.
const LINE = { left: 153.5, top: 592, right: 390, bottom: 652 };
const ADD_BOX_ABOVE = { left: 318, top: 198, right: 362, bottom: 242 };
const ADD_BOX_IN_THE_WAY = { left: 318, top: 600, right: 362, bottom: 644 };

const quietShopPage = {
  inViewFor: 6000,
  stillFor: 6000,
  pathname: '/shop',
  reducedMotion: false,
  tabHidden: false,
  panelOpen: false,
  line: LINE,
  findButtons: () => [ADD_BOX_ABOVE],
};

describe('when the WhatsApp line may come out by itself', () => {
  test('after 6 seconds in view and 1.2 seconds without scrolling, not before', () => {
    assert.equal(lineMayOpen(quietShopPage), true);
    assert.equal(lineMayOpen({ ...quietShopPage, inViewFor: 5999 }), false);
    assert.equal(lineMayOpen({ ...quietShopPage, inViewFor: 20000, stillFor: 1199 }), false);
    assert.equal(lineMayOpen({ ...quietShopPage, inViewFor: 20000, stillFor: 1200 }), true);
  });

  test('never while an add box lies where it would open', () => {
    const findButtons = () => [ADD_BOX_ABOVE, ADD_BOX_IN_THE_WAY];
    assert.equal(lineMayOpen({ ...quietShopPage, inViewFor: 60000, findButtons }), false);
  });

  // The search measures every button on the page and the component asks five times a
  // second, so a held page must never reach it (it once did, for the whole stay).
  const findButtons = () => assert.fail('searched the page for buttons');
  const holds = {
    'the bag, a menu or the cookie banner is open': { panelOpen: true },
    'the tab is hidden': { tabHidden: true },
    'the shopper asked for less motion': { reducedMotion: true },
    'the page hides the label, as the product page does': {
      line: { left: 0, top: 0, right: 0, bottom: 0 },
    },
    'the shopper is in the cart': { pathname: '/cart' },
    'the shopper is paying': { pathname: '/checkout' },
    'the shopper has just ordered': { pathname: '/checkout/confirmation' },
  };
  for (const [name, change] of Object.entries(holds)) {
    test(`never while ${name}, and without searching the page`, () => {
      assert.equal(lineMayOpen({ ...quietShopPage, inViewFor: 60000, findButtons, ...change }), false);
    });
  }
});
