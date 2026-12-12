'use client';

import { useCallback, useState, useSyncExternalStore } from 'react';
import MetaPixel from '@/components/MetaPixel/MetaPixel';
import styles from './MarketingConsent.module.css';

const STORAGE_KEY = 'sufiyana:marketing-consent';
const CHANGE_EVENT = 'sufiyana:marketing-consent-change';

/** 'granted' | 'denied' | 'undecided' — read straight from storage. */
function readChoice() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === 'granted' || stored === 'denied' ? stored : 'undecided';
  } catch {
    return 'undecided';
  }
}

function subscribe(onChange) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/**
 * Marketing-cookie consent banner.
 *
 * The banner, copy and "Customise" panel match the live storefront. The choice
 * lives in local storage and the Meta Pixel is only mounted once marketing
 * consent has been granted, so no marketing request leaves the browser before
 * the visitor agrees.
 *
 * The server snapshot is `pending`, which renders nothing: the banner depends on
 * a stored value that only exists in the browser.
 */
export default function MarketingConsent() {
  const choice = useSyncExternalStore(subscribe, readChoice, () => 'pending');
  const decide = useCallback((value) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      /* storage can be unavailable; the event below still applies the choice */
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  if (choice === 'pending') return null;

  return (
    <>
      {choice === 'granted' ? <MetaPixel /> : null}

      {choice === 'undecided' ? <ConsentBanner onDecide={decide} /> : null}
    </>
  );
}

function ConsentBanner({ onDecide }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <section
      className={styles.banner}
      role="dialog"
      aria-labelledby="marketing-consent-title"
      aria-describedby="marketing-consent-description"
    >
      <div className={styles.copy}>
        <p className={styles.eyebrow}>Your privacy matters</p>
        <h2 id="marketing-consent-title" className={styles.title}>
          Choose your cookie preferences
        </h2>
        <p id="marketing-consent-description" className={styles.description}>
          Essential cookies keep the shop working. With your permission, marketing cookies help us
          understand product interest and improve Sufiyana Threads. We never send your name, contact
          details, payment information, or order notes to Meta.
        </p>
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.secondaryButton}
          aria-expanded={expanded}
          aria-controls="marketing-consent-preferences"
          onClick={() => setExpanded((open) => !open)}
        >
          Customise
        </button>
        <button type="button" className={styles.primaryButton} onClick={() => onDecide('granted')}>
          Allow cookies
        </button>
      </div>

      {expanded ? (
        <div
          id="marketing-consent-preferences"
          className={styles.preferences}
          role="region"
          aria-label="Cookie preferences"
        >
          <div className={styles.preference}>
            <div>
              <h3>Essential cookies</h3>
              <p>Required for the basket, checkout, security, and your saved privacy choice.</p>
            </div>
            <span className={styles.alwaysOn}>Always on</span>
          </div>

          <div className={styles.preference}>
            <div>
              <h3>Marketing cookies</h3>
              <p>Help us understand which products visitors are interested in.</p>
            </div>
            <div className={styles.preferenceActions}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => onDecide('denied')}
              >
                Essential only
              </button>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => onDecide('granted')}
              >
                Allow cookies
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
