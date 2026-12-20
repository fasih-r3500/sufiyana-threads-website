'use client';

import { useCallback, useEffect, useState } from 'react';
import MetaPixel from '@/components/MetaPixel/MetaPixel';
import { syncMarketingConsentCookie, writeMarketingConsent } from '@/lib/meta/consent';
import { useMarketingConsent } from './useMarketingConsent';
import styles from './MarketingConsent.module.css';

/**
 * Marketing-cookie consent banner.
 *
 * The banner, copy and "Customise" panel match the live storefront. The choice
 * is stored under the previous storefront's key and values (accepted/declined),
 * with the old new-site key read as a fallback, and a first-party cookie mirrors
 * it so the server Conversions API can check consent after the response. The
 * Meta Pixel is only mounted once marketing consent has been granted, so no
 * marketing request leaves the browser before the visitor agrees.
 */
export default function MarketingConsent() {
  const choice = useMarketingConsent();

  const decide = useCallback((value) => {
    writeMarketingConsent(value);
  }, []);

  // Returning visitors who stored "accepted" in this browser need the cookie
  // the server checks when an order is placed; unknown clears any stale copy.
  useEffect(() => {
    if (choice === 'pending') return;
    syncMarketingConsentCookie(choice === 'unknown' ? '' : choice);
  }, [choice]);

  if (choice === 'pending') return null;

  return (
    <>
      {choice === 'accepted' ? <MetaPixel /> : null}

      {choice === 'unknown' ? <ConsentBanner onDecide={decide} /> : null}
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
        <button type="button" className={styles.primaryButton} onClick={() => onDecide('accepted')}>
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
                onClick={() => onDecide('declined')}
              >
                Essential only
              </button>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => onDecide('accepted')}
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
