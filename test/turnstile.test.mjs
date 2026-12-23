// Intent: ST-78 finding 5 and the captain's brief ask for a free Cloudflare
// Turnstile check verified on the server that guards Place order while keeping
// every shopper able to order when Cloudflare is slow or down. The captain chose
// that a missing token is put to Cloudflare, so a client's claim never skips it.

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  TURNSTILE_ACTION,
  TURNSTILE_MESSAGES,
  TURNSTILE_TOKEN_FIELD,
  TURNSTILE_VERIFY_URL,
  decideTurnstileOutcome,
  readTurnstileToken,
  turnstileConfig,
  verifyTurnstileSubmission,
  verifyTurnstileToken,
} from '../lib/checkout/turnstile.js';

function withEnv(overrides, fn) {
  const keys = ['NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'TURNSTILE_SECRET_KEY'];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  for (const key of keys) {
    if (key in overrides) process.env[key] = overrides[key];
    else delete process.env[key];
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const key of keys) {
        if (previous[key] === undefined) delete process.env[key];
        else process.env[key] = previous[key];
      }
    });
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('Turnstile configuration and form fields', () => {
  test('the check is configured only when both the public site key and server secret are set', async () => {
    await withEnv({}, () => {
      assert.deepEqual(turnstileConfig(), { siteKey: '', secretKey: '', configured: false });
    });
    await withEnv({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: 'site-key' }, () => {
      assert.equal(turnstileConfig().configured, false);
    });
    await withEnv({ TURNSTILE_SECRET_KEY: 'test-secret' }, () => {
      assert.equal(turnstileConfig().configured, false);
    });
    await withEnv(
      { NEXT_PUBLIC_TURNSTILE_SITE_KEY: '  site-key  ', TURNSTILE_SECRET_KEY: ' test-secret ' },
      () => {
        assert.deepEqual(turnstileConfig(), {
          siteKey: 'site-key',
          secretKey: 'test-secret',
          configured: true,
        });
      },
    );
  });

  test('the form reads the token, trimmed, and empty when absent', () => {
    const form = new FormData();
    form.set(TURNSTILE_TOKEN_FIELD, '  token-1  ');
    assert.equal(readTurnstileToken(form), 'token-1');
    assert.equal(readTurnstileToken(new FormData()), '');
    assert.equal(readTurnstileToken(null), '');
  });
});

describe('Turnstile verification with Cloudflare Siteverify', () => {
  test('no keys disables the check and never calls Cloudflare', async () => {
    let called = false;
    const result = await verifyTurnstileToken({
      token: 'token-1',
      config: { siteKey: '', secretKey: '', configured: false },
      fetchImpl: async () => {
        called = true;
        return jsonResponse({ success: true });
      },
    });
    assert.deepEqual(result, { ok: true, skipped: 'disabled' });
    assert.equal(called, false);
  });

  test('a missing token is put to Cloudflare and refused when Cloudflare answers', async () => {
    const sent = [];
    const result = await verifyTurnstileToken({
      token: '',
      config: { siteKey: 'site', secretKey: 'test-secret', configured: true },
      fetchImpl: async (url, options) => {
        sent.push(new URLSearchParams(options.body).get('response'));
        // Siteverify's answer to an empty response, read with the published test secret.
        return jsonResponse({ success: false, 'error-codes': ['missing-input-response'] });
      },
    });
    assert.deepEqual(sent, ['']);
    assert.equal(result.ok, false);
    assert.equal(result.code, 'bot_check_failed');
    assert.equal(result.error, TURNSTILE_MESSAGES.botCheckFailed);
  });

  test('a missing token lets the shopper order when Siteverify is unavailable', async () => {
    const config = { siteKey: 'site', secretKey: 'test-secret', configured: true };
    const outages = {
      network: async () => {
        throw new Error('network down');
      },
      server: async () => new Response('upstream failed', { status: 503 }),
      timeout: (url, { signal }) =>
        new Promise((resolve, reject) => {
          signal.addEventListener('abort', () =>
            reject(new DOMException('The operation was aborted.', 'AbortError')),
          );
        }),
    };
    for (const [name, fetchImpl] of Object.entries(outages)) {
      const result = await verifyTurnstileToken({ token: '', timeoutMs: 25, config, fetchImpl });
      assert.equal(result.ok, true, name);
      assert.equal(result.skipped, 'verify_error', name);
    }
  });

  test('a valid token is sent to Cloudflare with the server secret and action', async () => {
    const calls = [];
    const fetchImpl = async (url, options) => {
      calls.push({ url, options });
      return jsonResponse({ success: true, action: TURNSTILE_ACTION });
    };
    const result = await verifyTurnstileToken({
      token: 'token-valid',
      config: { siteKey: 'site', secretKey: 'test-secret', configured: true },
      fetchImpl,
    });

    assert.deepEqual(result, { ok: true });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, TURNSTILE_VERIFY_URL);
    assert.equal(calls[0].options.method, 'POST');
    const sent = new URLSearchParams(calls[0].options.body);
    assert.equal(sent.get('secret'), 'test-secret');
    assert.equal(sent.get('response'), 'token-valid');
  });

  test('a token Cloudflare rejects is refused with the shopper message', async () => {
    const config = { siteKey: 'site', secretKey: 'test-secret', configured: true };
    const rejected = await verifyTurnstileToken({
      token: 'bad-token',
      config,
      fetchImpl: async () =>
        jsonResponse({ success: false, 'error-codes': ['invalid-input-response'] }),
    });
    assert.equal(rejected.ok, false);
    assert.equal(rejected.code, 'bot_check_failed');
    assert.equal(rejected.error, TURNSTILE_MESSAGES.botCheckFailed);

    const duplicate = await verifyTurnstileToken({
      token: 'spent-token',
      config,
      fetchImpl: async () =>
        jsonResponse({ success: false, 'error-codes': ['timeout-or-duplicate'] }),
    });
    assert.equal(duplicate.ok, false);
    assert.equal(duplicate.code, 'bot_check_failed');
  });

  test('a token from another action is refused', () => {
    const outcome = decideTurnstileOutcome({
      status: 200,
      payload: { success: true, action: 'contact_form' },
    });
    assert.equal(outcome.ok, false);
    assert.equal(outcome.code, 'bot_check_failed');
  });

  test('Cloudflare network errors, timeouts and server failures let the shopper order', async () => {
    const config = { siteKey: 'site', secretKey: 'test-secret', configured: true };

    const network = await verifyTurnstileToken({
      token: 'token-1',
      config,
      fetchImpl: async () => {
        throw new Error('network down');
      },
    });
    assert.equal(network.ok, true);
    assert.equal(network.skipped, 'verify_error');

    const serverError = await verifyTurnstileToken({
      token: 'token-1',
      config,
      fetchImpl: async () => new Response('upstream failed', { status: 503 }),
    });
    assert.equal(serverError.ok, true);
    assert.equal(serverError.skipped, 'verify_error');

    const timedOut = await verifyTurnstileToken({
      token: 'token-1',
      timeoutMs: 25,
      config,
      fetchImpl: (url, { signal }) =>
        new Promise((resolve, reject) => {
          signal.addEventListener('abort', () =>
            reject(new DOMException('The operation was aborted.', 'AbortError')),
          );
        }),
    });
    assert.equal(timedOut.ok, true);
    assert.equal(timedOut.skipped, 'verify_error');

    for (const code of ['invalid-input-secret', 'missing-input-secret', 'internal-error']) {
      const outcome = decideTurnstileOutcome({
        status: 200,
        payload: { success: false, 'error-codes': [code] },
      });
      assert.deepEqual(outcome, { ok: true, skipped: 'verify_error', reason: code }, code);
    }

    const malformed = await verifyTurnstileToken({
      token: 'token-1',
      config,
      fetchImpl: async () => new Response('not json', { status: 200 }),
    });
    assert.equal(malformed.ok, true);
    assert.equal(malformed.skipped, 'verify_error');
  });

  test('the submission wrapper reads the form and verifies the token', async () => {
    const form = new FormData();
    form.set(TURNSTILE_TOKEN_FIELD, 'token-from-form');
    let sentBody = '';
    const result = await verifyTurnstileSubmission(form, {
      config: { siteKey: 'site', secretKey: 'test-secret', configured: true },
      fetchImpl: async (url, options) => {
        sentBody = options.body;
        return jsonResponse({ success: true });
      },
    });
    assert.deepEqual(result, { ok: true });
    assert.equal(new URLSearchParams(sentBody).get('response'), 'token-from-form');
  });
});
