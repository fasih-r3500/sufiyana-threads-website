'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { MOBILE_MEDIA_QUERY, chooseVideoSource, shouldAutoplayVideo } from '@/lib/video-source';

/** Network Information API, where a browser exposes it. */
function connection() {
  return navigator.connection ?? navigator.mozConnection ?? navigator.webkitConnection ?? null;
}

function readAutoPolicy() {
  const mobile = window.matchMedia(MOBILE_MEDIA_QUERY).matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const network = connection();
  return shouldAutoplayVideo({
    mobile,
    reducedMotion,
    saveData: Boolean(network?.saveData),
    effectiveType: network?.effectiveType ?? '',
  });
}

function subscribePolicy(onChange) {
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobileQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
  const network = connection();
  motionQuery.addEventListener('change', onChange);
  mobileQuery.addEventListener('change', onChange);
  network?.addEventListener?.('change', onChange);
  return () => {
    motionQuery.removeEventListener('change', onChange);
    mobileQuery.removeEventListener('change', onChange);
    network?.removeEventListener?.('change', onChange);
  };
}

const noopSubscribe = () => () => {};

const INTERACTION_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'scroll'];

/**
 * One video source and its playback policy for a decorative storefront film.
 *
 * The element renders without a src and with preload="none", so the poster is
 * the first paint and no media is requested until playback is actually wanted.
 * On a fast desktop the film starts once the page has loaded and the browser is
 * idle, or on the first interaction, whichever comes first. Phones, slow or
 * save-data connections and reduced motion keep the poster with an explicit
 * play control the visitor can press.
 */
export default function useDeferredVideo({ candidates, auto = true }) {
  const videoRef = useRef(null);
  const [src, setSrc] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [autoFailed, setAutoFailed] = useState(false);
  const [unplayable, setUnplayable] = useState(false);
  const [userEngaged, setUserEngaged] = useState(false);
  const sourceChosenRef = useRef(false);
  const userStartedRef = useRef(false);
  const userPausedRef = useRef(false);

  const subscribe = useCallback(
    (onChange) => (auto ? subscribePolicy(onChange) : noopSubscribe()),
    [auto],
  );
  const getSnapshot = useCallback(() => (auto ? readAutoPolicy() : false), [auto]);
  const autoAllowed = useSyncExternalStore(subscribe, getSnapshot, () => false);
  // Once the visitor has used the play control, keep it visible even if the
  // policy later allows autoplay again (rotation or connection change), so a
  // playing or paused film never loses its only pause and play control.
  const mode = unplayable
    ? 'unavailable'
    : auto && autoAllowed && !autoFailed && !userEngaged
      ? 'auto'
      : 'manual';

  const start = useCallback(() => {
    if (sourceChosenRef.current) {
      const node = videoRef.current;
      if (node) node.play()?.catch(() => {});
      return;
    }

    const mobile = window.matchMedia(MOBILE_MEDIA_QUERY).matches;
    const probe = videoRef.current ?? document.createElement('video');
    const chosen = chooseVideoSource(candidates, {
      mobile,
      canPlayType: (type) => {
        try {
          return probe.canPlayType(type) !== '';
        } catch {
          return false;
        }
      },
    });
    if (!chosen) {
      // Nothing playable here: stay on the poster and hide the dead control.
      setUnplayable(true);
      return;
    }
    sourceChosenRef.current = true;
    setSrc(chosen.src);
  }, [candidates]);

  // React writes the chosen src before this while preload="none" holds the
  // request back, so play() is both the first fetch and the playback start.
  useEffect(() => {
    const node = videoRef.current;
    if (!node || !src) return;
    const attempt = node.play();
    if (attempt?.catch) {
      attempt.catch(() => {
        if (!userStartedRef.current) setAutoFailed(true);
      });
    }
  }, [src]);

  // Turning reduced motion on mid-visit stops an automatic film; a film the
  // visitor started explicitly stays theirs to pause.
  useEffect(() => {
    if (mode !== 'manual' || userStartedRef.current) return;
    const node = videoRef.current;
    if (node && !node.paused) node.pause();
  }, [mode]);

  // Fast desktop: start after load plus idle, or on the first interaction.
  useEffect(() => {
    if (!auto || mode !== 'auto' || userPausedRef.current) return undefined;

    let cancelled = false;
    const cleanupFns = [];
    let idleId = null;
    let timeoutId = null;

    const runCleanup = () => {
      while (cleanupFns.length) cleanupFns.pop()();
    };

    const startNow = () => {
      if (cancelled) return;
      cancelled = true;
      runCleanup();
      start();
    };

    for (const event of INTERACTION_EVENTS) {
      window.addEventListener(event, startNow, { passive: true, once: true });
      cleanupFns.push(() => window.removeEventListener(event, startNow));
    }

    const scheduleIdle = () => {
      if (cancelled) return;
      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(startNow, { timeout: 2000 });
        cleanupFns.push(() => {
          if (idleId != null) window.cancelIdleCallback(idleId);
        });
      } else {
        timeoutId = window.setTimeout(startNow, 300);
        cleanupFns.push(() => {
          if (timeoutId != null) window.clearTimeout(timeoutId);
        });
      }
    };

    if (document.readyState === 'complete') {
      scheduleIdle();
    } else {
      const onLoad = () => scheduleIdle();
      window.addEventListener('load', onLoad, { once: true });
      cleanupFns.push(() => window.removeEventListener('load', onLoad));
    }

    return () => {
      cancelled = true;
      runCleanup();
    };
  }, [auto, mode, start]);

  const play = useCallback(() => {
    userStartedRef.current = true;
    userPausedRef.current = false;
    setUserEngaged(true);
    start();
  }, [start]);

  const pause = useCallback(() => {
    userPausedRef.current = true;
    setUserEngaged(true);
    videoRef.current?.pause();
  }, []);

  const toggle = useCallback(() => {
    const node = videoRef.current;
    if (node && !node.paused) pause();
    else play();
  }, [pause, play]);

  const onPlay = useCallback(() => setPlaying(true), []);
  const onPause = useCallback(() => setPlaying(false), []);

  return { videoRef, src, mode, playing, toggle, onPlay, onPause };
}
