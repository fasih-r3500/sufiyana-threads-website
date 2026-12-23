import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { describe, test } from 'node:test';

// Intent: the security review's findings 8 and 12 ask for security headers
// (frame protection, nosniff, referrer and permissions policy, no X-Powered-By,
// no blocking CSP) and a two-hour lifetime for st_order_id and
// st_order_instructions in lib/checkout/session.js.

const fakeCookies = 'data:text/javascript,' + encodeURIComponent(
  'export async function cookies() { return globalThis.__stCookieStore; }',
);

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/headers') {
      return { url: fakeCookies, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const session = await import('../lib/checkout/session.js');

describe('storefront security headers', () => {
  test('every path gets frame, nosniff, referrer and permissions headers and no blocking CSP', async () => {
    const { default: config } = await import('../next.config.mjs');

    assert.equal(config.poweredByHeader, false);

    const rules = await config.headers();
    const catchAll = rules.filter((rule) => rule.source === '/:path*');
    assert.equal(catchAll.length, 1);

    const headers = Object.fromEntries(
      catchAll[0].headers.map(({ key, value }) => [key.toLowerCase(), value]),
    );
    assert.equal(headers['x-frame-options'], 'DENY');
    assert.equal(headers['x-content-type-options'], 'nosniff');
    assert.equal(headers['referrer-policy'], 'strict-origin-when-cross-origin');
    assert.equal(headers['permissions-policy'], 'camera=(), microphone=(), geolocation=()');
    assert.equal('content-security-policy' in headers, false);
  });
});

describe('order confirmation cookie lifetime', () => {
  const TWO_HOURS_IN_SECONDS = 60 * 60 * 2;

  function captureSetCalls() {
    const calls = [];
    globalThis.__stCookieStore = {
      get: () => undefined,
      set: (name, value, options) => calls.push({ name, value, options }),
    };
    return calls;
  }

  test('st_order_id lasts two hours', async () => {
    const calls = captureSetCalls();
    await session.writeOrderId('order_1');

    assert.equal(calls.length, 1);
    assert.equal(calls[0].name, 'st_order_id');
    assert.equal(calls[0].value, 'order_1');
    assert.equal(calls[0].options.maxAge, TWO_HOURS_IN_SECONDS);
    assert.equal(calls[0].options.httpOnly, true);
  });

  test('st_order_instructions lasts two hours', async () => {
    const calls = captureSetCalls();
    await session.writeOrderInstructions({
      method: 'bank_transfer',
      instructions: [{ label: 'Bank', value: 'Ask on WhatsApp' }],
      whatsapp_url: 'https://wa.me/923001234567',
      hold_hours: 48,
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].name, 'st_order_instructions');
    assert.equal(calls[0].options.maxAge, TWO_HOURS_IN_SECONDS);
    assert.equal(calls[0].options.httpOnly, true);
  });
});
