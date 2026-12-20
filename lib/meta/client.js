'use client';

import {
  DEFAULT_META_PIXEL_ID,
  META_CURRENCY,
  META_PIXEL_SCRIPT_ID,
  META_PIXEL_SCRIPT_SRC,
  addToCartPayload,
  contactPayload,
  initiateCheckoutPayload,
  purchaseEventId,
  purchasePayload,
  purchaseStorageKey,
  viewContentPayload,
} from './core.js';
import { readMarketingConsent } from './consent.js';

const PIXEL_ID = String(process.env.NEXT_PUBLIC_META_PIXEL_ID ?? '').trim() || DEFAULT_META_PIXEL_ID;

let initialized = false;
let trackingEnabled = false;
const sentPurchaseIds = new Set();

function canUseBrowser() {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

/**
 * Creates the standard Meta queue and loads the SDK only after consent. The
 * pixel id is a public identifier read from NEXT_PUBLIC_META_PIXEL_ID, with
 * the shop's existing pixel as the fallback so the connection survives a
 * missing environment setting.
 */
export function initializeMetaPixel() {
  if (!canUseBrowser() || !PIXEL_ID) return false;
  if (readMarketingConsent() !== 'accepted') {
    trackingEnabled = false;
    return false;
  }

  if (initialized) {
    trackingEnabled = true;
    return true;
  }

  const queuedPixel = window.fbq;
  if (queuedPixel) {
    queuedPixel('init', PIXEL_ID);
    initialized = true;
    trackingEnabled = true;
    return true;
  }

  const fbq = function (...args) {
    if (fbq.callMethod) {
      fbq.callMethod(...args);
    } else {
      fbq.queue?.push(args);
    }
  };
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.queue = [];
  window.fbq = fbq;
  window._fbq = fbq;
  fbq('init', PIXEL_ID);

  if (!document.getElementById(META_PIXEL_SCRIPT_ID)) {
    const script = document.createElement('script');
    script.id = META_PIXEL_SCRIPT_ID;
    script.async = true;
    script.src = META_PIXEL_SCRIPT_SRC;
    document.head.appendChild(script);
  }

  initialized = true;
  trackingEnabled = true;
  return true;
}

export function disableMetaPixel() {
  trackingEnabled = false;
}

function ensureTracking() {
  if (!canUseBrowser()) return false;
  if (readMarketingConsent() !== 'accepted') {
    trackingEnabled = false;
    return false;
  }
  if (!initialized) return initializeMetaPixel();
  trackingEnabled = true;
  return Boolean(window.fbq);
}

function track(eventName, parameters, options) {
  if (!ensureTracking() || !window.fbq) return false;

  try {
    if (parameters && options) {
      window.fbq('track', eventName, parameters, options);
    } else if (parameters) {
      window.fbq('track', eventName, parameters);
    } else {
      window.fbq('track', eventName);
    }
    return true;
  } catch {
    return false;
  }
}

export function trackPageView() {
  return track('PageView');
}

export function trackViewContent(product) {
  return track('ViewContent', viewContentPayload(product));
}

export function trackAddToCart(product) {
  return track('AddToCart', addToCartPayload(product));
}

export function trackInitiateCheckout(items, currency = META_CURRENCY) {
  const payload = initiateCheckoutPayload(items, { currency });
  if (!payload) return false;
  return track('InitiateCheckout', payload);
}

export function trackContact(placement) {
  const payload = contactPayload(placement);
  if (!payload) return false;
  return track('Contact', payload);
}

export function trackPurchase(orderId, items, value, currency = META_CURRENCY) {
  if (!orderId || !Array.isArray(items) || items.length === 0) return false;
  if (!ensureTracking()) return false;

  const storageKey = purchaseStorageKey(orderId);
  if (sentPurchaseIds.has(orderId)) return false;

  try {
    if (window.localStorage.getItem(storageKey) === 'sent') return false;
  } catch {
    // Continue with the in-memory guard when storage is unavailable.
  }

  const payload = purchasePayload({ orderId, items, value, currency });
  if (!payload) return false;

  const sent = track('Purchase', payload, { eventID: purchaseEventId(orderId) });
  if (sent) {
    sentPurchaseIds.add(orderId);
    try {
      window.localStorage.setItem(storageKey, 'sent');
    } catch {
      // The event is queued or sent; this browser just cannot persist the guard.
    }
  }

  return sent;
}
