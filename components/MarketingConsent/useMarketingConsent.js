'use client';

import { useSyncExternalStore } from 'react';
import { readMarketingConsent, subscribeMarketingConsent } from '@/lib/meta/consent';

export function useMarketingConsent() {
  return useSyncExternalStore(subscribeMarketingConsent, readMarketingConsent, () => 'pending');
}
