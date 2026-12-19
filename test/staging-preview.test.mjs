// Staging preview deployments must never write to the live shop or create live orders.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const STORE_ENV = {
  MEDUSA_BACKEND_URL: 'https://store.test',
  MEDUSA_PUBLISHABLE_KEY: 'pk_test_dummy',
};

async function withEnv(overrides, fn) {
  const previous = {};
  for (const [key, value] of Object.entries({ ...STORE_ENV, ...overrides })) {
    previous[key] = process.env[key];
    process.env[key] = value;
  }
  try {
    return await fn();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('a preview deployment still reads the catalog from the live store', async () => {
  await withEnv({ VERCEL_ENV: 'preview' }, async () => {
    const { storeConfigured } = await import('../lib/store.js?staging-preview-catalog');
    assert.equal(storeConfigured, true);
  });
});

test('a preview deployment refuses cart and order operations before any fetch', async () => {
  await withEnv({ VERCEL_ENV: 'preview' }, async () => {
    const { createStoreClient, storeApiConfigured } = await import(
      '../lib/checkout/store-client.js?staging-preview-write'
    );
    assert.equal(storeApiConfigured, false);

    const originalFetch = globalThis.fetch;
    let fetched = false;
    globalThis.fetch = async () => {
      fetched = true;
      return new Response('{}', { status: 200 });
    };
    try {
      const client = createStoreClient();
      await assert.rejects(
        () => client.createCart({ regionId: 'reg_pk' }),
        (error) => error.code === 'not_configured',
      );
      await assert.rejects(
        () => client.completeCart('cart_1'),
        (error) => error.code === 'not_configured',
      );
      assert.equal(fetched, false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

test('production keeps the cart and order client configured', async () => {
  await withEnv({ VERCEL_ENV: 'production' }, async () => {
    const { storeApiConfigured } = await import(
      '../lib/checkout/store-client.js?staging-production'
    );
    assert.equal(storeApiConfigured, true);
  });
});
