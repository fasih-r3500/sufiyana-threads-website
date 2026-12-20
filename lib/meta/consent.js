'use client';

import {
  LEGACY_MARKETING_CONSENT_KEY,
  MARKETING_CONSENT_CHANGE_EVENT,
  MARKETING_CONSENT_COOKIE,
  MARKETING_CONSENT_KEY,
  normalizeConsent,
} from './core.js';

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;

// If storage is blocked, the choice still applies for this page view.
let memoryChoice = 'unknown';

function readStored(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readCookie() {
  if (typeof document === 'undefined') return 'unknown';
  const prefix = `${MARKETING_CONSENT_COOKIE}=`;
  const entry = String(document.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return normalizeConsent(entry ? entry.slice(prefix.length) : '');
}

export function readMarketingConsent() {
  if (typeof window === 'undefined') return 'unknown';

  const current = normalizeConsent(readStored(MARKETING_CONSENT_KEY));
  if (current !== 'unknown') return current;

  const legacy = normalizeConsent(readStored(LEGACY_MARKETING_CONSENT_KEY));
  if (legacy !== 'unknown') return legacy;

  const cookie = readCookie();
  if (cookie !== 'unknown') return cookie;

  return memoryChoice;
}

export function syncMarketingConsentCookie(value) {
  if (typeof document === 'undefined') return;

  const normalized = normalizeConsent(value);
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  if (normalized === 'accepted' || normalized === 'declined') {
    document.cookie = `${MARKETING_CONSENT_COOKIE}=${normalized}; Path=/; Max-Age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
  } else {
    document.cookie = `${MARKETING_CONSENT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  }
}

export function writeMarketingConsent(value) {
  if (typeof window === 'undefined') return 'unknown';

  const normalized = normalizeConsent(value);
  memoryChoice = normalized;

  try {
    if (normalized === 'unknown') {
      window.localStorage.removeItem(MARKETING_CONSENT_KEY);
    } else {
      window.localStorage.setItem(MARKETING_CONSENT_KEY, normalized);
    }
    window.localStorage.removeItem(LEGACY_MARKETING_CONSENT_KEY);
  } catch {
    // Cookie and in-memory choice still hold for this session.
  }

  syncMarketingConsentCookie(normalized);
  window.dispatchEvent(new Event(MARKETING_CONSENT_CHANGE_EVENT));
  return normalized;
}

export function subscribeMarketingConsent(onChange) {
  if (typeof window === 'undefined') return () => {};

  window.addEventListener(MARKETING_CONSENT_CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(MARKETING_CONSENT_CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}
