/**
 * Cloudflare Turnstile verification for Place order.
 *
 * The secret key is server-only (no NEXT_PUBLIC_ prefix). The check fails open
 * when Cloudflare is slow, down or misconfigured so a shopper is never blocked
 * from ordering by the bot check itself; only an explicit token rejection
 * refuses the order. The backend's open-order cap still applies.
 */

export const TURNSTILE_ACTION = 'place_order';
export const TURNSTILE_TOKEN_FIELD = 'cf-turnstile-response';
export const TURNSTILE_UNAVAILABLE_FIELD = 'turnstile_unavailable';
export const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
export const TURNSTILE_TIMEOUT_MS = 5000;

export const TURNSTILE_MESSAGES = {
  botCheckFailed:
    'We could not confirm this order was placed by a person. Nothing has been charged. Please try again in a moment.',
};

// Only these error codes mean Cloudflare rejected the token itself. Network,
// timeout, non-200, bad secret and internal errors are availability problems
// and must let the shopper continue to the store.
const REJECTED_TOKEN_ERRORS = new Set([
  'missing-input-response',
  'invalid-input-response',
  'timeout-or-duplicate',
  'bad-request',
]);

export function turnstileConfig() {
  const siteKey = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '').trim();
  const secretKey = (process.env.TURNSTILE_SECRET_KEY ?? '').trim();
  return { siteKey, secretKey, configured: Boolean(siteKey && secretKey) };
}

export function readTurnstileFields(formData) {
  const tokenValue = formData?.get?.(TURNSTILE_TOKEN_FIELD);
  const unavailableValue = formData?.get?.(TURNSTILE_UNAVAILABLE_FIELD);
  return {
    token: typeof tokenValue === 'string' ? tokenValue.trim() : '',
    unavailable: unavailableValue === '1' || unavailableValue === 'true',
  };
}

function rejection(reason) {
  return {
    ok: false,
    code: 'bot_check_failed',
    error: TURNSTILE_MESSAGES.botCheckFailed,
    reason,
  };
}

/** Turn a Siteverify response into an allow or refuse decision. */
export function decideTurnstileOutcome({ status = 0, payload = null, error = null } = {}) {
  if (error) return { ok: true, skipped: 'verify_error', reason: error.name || 'fetch_error' };
  if (status < 200 || status >= 300) {
    return { ok: true, skipped: 'verify_error', reason: `http_${status}` };
  }
  if (!payload || typeof payload !== 'object') {
    return { ok: true, skipped: 'verify_error', reason: 'invalid_payload' };
  }

  if (payload.success === true) {
    if (payload.action && payload.action !== TURNSTILE_ACTION) {
      return rejection('action_mismatch');
    }
    return { ok: true };
  }

  const codes = Array.isArray(payload['error-codes']) ? payload['error-codes'] : [];
  if (codes.some((code) => REJECTED_TOKEN_ERRORS.has(code))) {
    return rejection(codes.join(',') || 'rejected');
  }
  return { ok: true, skipped: 'verify_error', reason: codes.join(',') || 'not_success' };
}

/**
 * Verify one Turnstile token with Cloudflare.
 *
 * Missing token with the client's unavailable marker, a timeout, a network
 * failure or a Cloudflare availability error allows the order. A token that
 * Cloudflare explicitly rejects refuses it.
 */
export async function verifyTurnstileToken({
  token = '',
  unavailable = false,
  fetchImpl = fetch,
  timeoutMs = TURNSTILE_TIMEOUT_MS,
  config = turnstileConfig(),
} = {}) {
  if (!config.configured) return { ok: true, skipped: 'disabled' };

  if (!token) {
    if (unavailable) return { ok: true, skipped: 'unavailable' };
    return rejection('missing_token');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(1, timeoutMs));
  const form = new URLSearchParams({ secret: config.secretKey, response: token });

  let response = null;
  let payload = null;
  let fetchError = null;
  try {
    response = await fetchImpl(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: controller.signal,
    });
    const text = await response.text();
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }
  } catch (error) {
    fetchError = error;
  } finally {
    clearTimeout(timer);
  }

  if (fetchError) return decideTurnstileOutcome({ error: fetchError });
  return decideTurnstileOutcome({ status: response?.status ?? 0, payload });
}

/** Read the Turnstile fields from a Place order form and verify them. */
export async function verifyTurnstileSubmission(formData, options = {}) {
  const { token, unavailable } = readTurnstileFields(formData);
  return verifyTurnstileToken({ token, unavailable, ...options });
}
