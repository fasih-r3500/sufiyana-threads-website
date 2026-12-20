'use client';

import { useEffect } from 'react';
import { useMarketingConsent } from '@/components/MarketingConsent/useMarketingConsent';
import { trackPurchase } from '@/lib/meta/client';

export default function PurchaseTracker({ orderId, items, value, currency, eligible }) {
  const consent = useMarketingConsent();

  useEffect(() => {
    if (consent !== 'accepted' || !eligible) return;
    trackPurchase(orderId, items, value, currency);
  }, [consent, eligible, orderId, items, value, currency]);

  return null;
}
