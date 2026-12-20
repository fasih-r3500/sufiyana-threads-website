'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { disableMetaPixel, initializeMetaPixel, trackPageView } from '@/lib/meta/client';

/**
 * Meta Pixel page views.
 *
 * Mounted only after marketing consent has been granted, so the SDK and its
 * first PageView never load before the visitor agrees. Each actual path once,
 * including client-side route changes, matching the previous storefront.
 */
export default function MetaPixel() {
  const pathname = usePathname();
  const lastTracked = useRef(null);

  useEffect(() => {
    initializeMetaPixel();
    return () => {
      disableMetaPixel();
      lastTracked.current = null;
    };
  }, []);

  useEffect(() => {
    if (!initializeMetaPixel()) return;
    if (typeof window === 'undefined') return;

    const current = `${window.location.pathname}${window.location.search}`;
    if (lastTracked.current === current) return;
    if (trackPageView()) lastTracked.current = current;
  }, [pathname]);

  return null;
}
