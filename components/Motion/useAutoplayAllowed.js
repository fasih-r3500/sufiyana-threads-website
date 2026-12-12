'use client';

import { useEffect, useSyncExternalStore } from 'react';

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

/**
 * Starts a `preload="none"` video once the connection allows it. The element is
 * rendered without `autoPlay`: a `preload="none"` load the browser has already
 * skipped is not restarted by adding the attribute later, so playback is started
 * explicitly here. When autoplay is not allowed — including when it stops being allowed
 * mid-visit — the video is paused and left as a still.
 */
export function useAutoplayVideo(ref, active = true) {
  const allowed = useAutoplayAllowed();

  useEffect(() => {
    const node = ref.current;
    if (!node || !active) return;
    if (!allowed) {
      node.pause();
      return;
    }
    if (node.networkState === node.NETWORK_EMPTY) node.load();
    node.play()?.catch(() => {});
  }, [ref, active, allowed]);
}
