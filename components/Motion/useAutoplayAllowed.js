'use client';

import { useSyncExternalStore } from 'react';

/**
 * Whether decorative autoplaying video is appropriate right now.
 *
 * False when the visitor asked for reduced motion, or when the browser reports a
 * data-saver mode or a very slow connection (2g / slow-2g). The poster image is
 * already painted in that case, so nothing looks broken — the film simply does
 * not download until the visitor is on a connection that can afford it.
 *
 * Read through useSyncExternalStore so the value comes from the browser rather
 * than from an effect that writes state after paint. The server snapshot is
 * `false`: the first paint is always the poster.
 */

function connection() {
  return navigator.connection ?? navigator.mozConnection ?? navigator.webkitConnection ?? null;
}

function getSnapshot() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const network = connection();
  const saveData = Boolean(network?.saveData);
  const slow = ['slow-2g', '2g'].includes(network?.effectiveType ?? '');
  return !reduceMotion && !saveData && !slow;
}

function subscribe(onChange) {
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  motionQuery.addEventListener('change', onChange);
  const network = connection();
  network?.addEventListener?.('change', onChange);
  return () => {
    motionQuery.removeEventListener('change', onChange);
    network?.removeEventListener?.('change', onChange);
  };
}

export default function useAutoplayAllowed() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
