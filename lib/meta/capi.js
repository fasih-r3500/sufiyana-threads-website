/**
 * Server-side Meta Conversions API sender.
 *
 * Shares the Purchase event id and custom_data with the browser pixel so Meta
 * deduplicates the pair. The access token stays in the server environment and
 * is sent only in the POST body; failures are returned as data and never
 * thrown into the checkout flow.
 */

import {
  DEFAULT_META_PIXEL_ID,
  META_CURRENCY,
  META_GRAPH_API_VERSION,
  purchaseEventId,
  purchasePayload,
} from './core.js';

const DEFAULT_GRAPH_API_BASE = 'https://graph.facebook.com';

export function metaPixelId(env = process.env) {
  return (
    String(env.NEXT_PUBLIC_META_PIXEL_ID ?? '').trim() ||
    String(env.META_PIXEL_ID ?? '').trim() ||
    DEFAULT_META_PIXEL_ID
  );
}

export function metaConversionsToken(env = process.env) {
  return String(env.META_CONVERSIONS_API_TOKEN ?? '').trim();
}

export function metaConversionsConfigured(env = process.env) {
  return Boolean(metaPixelId(env) && metaConversionsToken(env));
}

export function conversionApiUrl({
  pixelId = metaPixelId(),
  apiBase = process.env.META_GRAPH_API_BASE,
  apiVersion = process.env.META_GRAPH_API_VERSION,
} = {}) {
  // META_GRAPH_API_BASE lets the local proof point at a stub endpoint; when
  // unset it is always Meta's Graph host.
  const base = String(apiBase || DEFAULT_GRAPH_API_BASE).trim().replace(/\/+$/, '');
  const version = String(apiVersion || META_GRAPH_API_VERSION)
    .trim()
    .replace(/^\/+|\/+$/g, '');
  return `${base}/${version}/${encodeURIComponent(pixelId)}/events`;
}

export function buildPurchaseConversionEvent({
  orderId,
  items,
  value,
  currency = META_CURRENCY,
  eventSourceUrl,
  eventTime = Math.floor(Date.now() / 1000),
  userData = {},
} = {}) {
  const customData = purchasePayload({ orderId, items, value, currency });
  if (!customData) return null;

  const user_data = {};
  if (userData.clientIp) user_data.client_ip_address = String(userData.clientIp);
  if (userData.clientUserAgent) user_data.client_user_agent = String(userData.clientUserAgent);
  if (userData.fbp) user_data.fbp = String(userData.fbp);
  if (userData.fbc) user_data.fbc = String(userData.fbc);

  return {
    event_name: 'Purchase',
    event_time: eventTime,
    event_id: purchaseEventId(orderId),
    action_source: 'website',
    ...(eventSourceUrl ? { event_source_url: eventSourceUrl } : {}),
    user_data,
    custom_data: customData,
  };
}

export async function sendPurchaseConversion({
  orderId,
  items,
  value,
  currency = META_CURRENCY,
  eventSourceUrl,
  userData = {},
  fetchImpl = fetch,
  env = process.env,
  now = Date.now(),
  timeoutMs = 4000,
} = {}) {
  const pixelId = metaPixelId(env);
  const token = metaConversionsToken(env);
  if (!pixelId || !token) return { ok: false, skipped: 'not_configured' };

  const event = buildPurchaseConversionEvent({
    orderId,
    items,
    value,
    currency,
    eventSourceUrl,
    eventTime: Math.floor(now / 1000),
    userData,
  });
  if (!event) return { ok: false, skipped: 'empty_event' };

  const url = conversionApiUrl({
    pixelId,
    apiBase: env.META_GRAPH_API_BASE,
    apiVersion: env.META_GRAPH_API_VERSION,
  });

  try {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ data: [event], access_token: token }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return { ok: Boolean(response?.ok), status: response?.status ?? 0 };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.name : 'fetch_failed' };
  }
}
