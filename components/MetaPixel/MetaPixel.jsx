'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Meta Pixel.
 *
 * The pixel id is configuration (`NEXT_PUBLIC_META_PIXEL_ID`); with no id set,
 * nothing is loaded. This component is only mounted after marketing consent has
 * been granted, so the pixel never fires before the visitor agrees. Page views
 * are re-sent on client-side navigation, the same way the live storefront does.
 */

const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? '';

function pageview() {
  if (typeof window === 'undefined' || !window.fbq) return;
  window.fbq('track', 'PageView');
}

export default function MetaPixel() {
  const pathname = usePathname();
  const trackedPath = useRef(null);

  useEffect(() => {
    if (!PIXEL_ID) return undefined;

    if (!window.fbq) {
      const fbq = function (...args) {
        fbq.callMethod ? fbq.callMethod.apply(fbq, args) : fbq.queue.push(args);
      };
      fbq.push = fbq;
      fbq.loaded = true;
      fbq.version = '2.0';
      fbq.queue = [];
      window.fbq = window.fbq || fbq;
      window._fbq = window._fbq || window.fbq;

      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(script);
    } else if (!window.fbq.loaded) {
      return undefined;
    }

    window.fbq('init', PIXEL_ID);

    return undefined;
  }, []);

  // One page view per path: the first render and every client-side route change.
  useEffect(() => {
    if (!PIXEL_ID || !window.fbq || trackedPath.current === pathname) return;
    trackedPath.current = pathname;
    pageview();
  }, [pathname]);

  return null;
}
