'use client';

import { useEffect, useRef } from 'react';
import { useMarketingConsent } from '@/components/MarketingConsent/useMarketingConsent';
import { trackInitiateCheckout } from '@/lib/meta/client';

export default function CheckoutMetaTracker({ items, currency }) {
  const consent = useMarketingConsent();
  const tracked = useRef(false);

  useEffect(() => {
    if (consent !== 'accepted' || tracked.current || !Array.isArray(items) || items.length === 0) {
      return;
    }
    if (trackInitiateCheckout(items, currency)) tracked.current = true;
  }, [consent, items, currency]);

  return null;
}
