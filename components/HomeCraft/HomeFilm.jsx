'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { MOBILE_MEDIA_QUERY, chooseVideoSource } from '@/lib/video-source';
import {
  craftFilmAssets,
  craftFilmCandidates,
  shouldAutoPlayCraftFilm,
} from '@/lib/craft-film';
import styles from './HomeCraft.module.css';

const FILM = craftFilmAssets();
const CANDIDATES = craftFilmCandidates(FILM);

/** Network Information API, where a browser exposes it. */
function connection() {
  return navigator.connection ?? navigator.mozConnection ?? navigator.webkitConnection ?? null;
}

function readPolicy() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const network = connection();
  return shouldAutoPlayCraftFilm({
    reducedMotion,
    saveData: Boolean(network?.saveData),
    effectiveType: network?.effectiveType ?? '',
  });
}

function subscribePolicy(onChange) {
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const network = connection();
  motionQuery.addEventListener('change', onChange);
  network?.addEventListener?.('change', onChange);
  return () => {
    motionQuery.removeEventListener('change', onChange);
    network?.removeEventListener?.('change', onChange);
  };
}

function subscribePageLoad(onChange) {
  if (document.readyState === 'complete') return () => {};
  window.addEventListener('load', onChange, { once: true });
  return () => window.removeEventListener('load', onChange);
}

function readPageLoaded() {
  return document.readyState === 'complete';
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />
    </svg>
  );
}

/**
 * Framed hand embroidery film inside How each piece is made. It has its own
 * policy, separate from the About page film and product videos: muted inline
 * autoplay on phones and computers, but only after the page has loaded and the
 * film is within about one screen of view. It pauses off screen or in a hidden
 * tab and always keeps a visible play/pause button. Reduced motion, data saver,
 * 2G/3G and a browser that refuses play() keep the poster with the button.
 */
export default function HomeFilm() {
  const videoRef = useRef(null);
  const userInitiatedRef = useRef(false);
  const [src, setSrc] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [nearView, setNearView] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [autoFailed, setAutoFailed] = useState(false);
  const [userInitiated, setUserInitiated] = useState(false);
  const [userPaused, setUserPaused] = useState(false);

  const autoAllowed = useSyncExternalStore(subscribePolicy, readPolicy, () => true);
  const pageLoaded = useSyncExternalStore(subscribePageLoad, readPageLoaded, () => false);

  const ensureSource = useCallback(() => {
    const mobile = window.matchMedia(MOBILE_MEDIA_QUERY).matches;
    const probe = videoRef.current ?? document.createElement('video');
    const chosen = chooseVideoSource(CANDIDATES, {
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
      setUnavailable(true);
      return false;
    }
    setUnavailable(false);
    setReady(false);
    setSrc(chosen.src);
    return true;
  }, []);

  // One observer prepares the file within about one screen of view; the other
  // pauses it as soon as it leaves the viewport.
  useEffect(() => {
    const node = videoRef.current;
    if (!node || typeof IntersectionObserver !== 'function') {
      setNearView(true);
      setOnScreen(true);
      return undefined;
    }
    const near = new IntersectionObserver(
      ([entry]) => setNearView(entry.isIntersecting),
      { rootMargin: '100% 0px' },
    );
    const visible = new IntersectionObserver(
      ([entry]) => setOnScreen(entry.isIntersecting),
      { threshold: 0.01 },
    );
    near.observe(node);
    visible.observe(node);
    return () => {
      near.disconnect();
      visible.disconnect();
    };
  }, []);

  useEffect(() => {
    const update = () => setHidden(document.hidden);
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  useEffect(() => {
    if (src || unavailable) return;
    if (!pageLoaded || !nearView || hidden) return;
    if (!autoAllowed || autoFailed || userInitiated) return;
    ensureSource();
  }, [
    src,
    unavailable,
    pageLoaded,
    nearView,
    hidden,
    autoAllowed,
    autoFailed,
    userInitiated,
    ensureSource,
  ]);

  useEffect(() => {
    const node = videoRef.current;
    if (!node) return;
    if (!src) return;
    const allowed = userInitiated || (autoAllowed && !autoFailed);
    const shouldPlay = onScreen && !hidden && !userPaused && allowed;
    if (shouldPlay) {
      const attempt = node.play();
      if (attempt?.catch) {
        attempt.catch(() => {
          if (userInitiatedRef.current) return;
          setAutoFailed(true);
          setSrc(null);
          setReady(false);
        });
      }
    } else {
      node.pause();
    }
  }, [src, onScreen, hidden, userPaused, autoAllowed, autoFailed, userInitiated]);

  const toggle = useCallback(() => {
    const node = videoRef.current;
    if (node && !node.paused) {
      setUserPaused(true);
      node.pause();
      return;
    }
    userInitiatedRef.current = true;
    setUserInitiated(true);
    setUserPaused(false);
    setAutoFailed(false);
    if (src) {
      const attempt = node?.play();
      if (attempt?.catch) attempt.catch(() => {});
    } else {
      ensureSource();
    }
  }, [src, ensureSource]);

  return (
    <div className={styles.frame}>
      <picture className={styles.poster}>
        <source media={MOBILE_MEDIA_QUERY} srcSet={FILM.mobile.poster} />
        <img
          className={styles.posterImage}
          src={FILM.desktop.poster}
          alt=""
          loading="lazy"
          decoding="async"
        />
      </picture>
      <video
        ref={videoRef}
        className={`${styles.video} ${ready ? styles.videoReady : ''}`}
        src={src ?? undefined}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onLoadedData={() => setReady(true)}
        onEmptied={() => setReady(false)}
        loop
        muted
        playsInline
        preload={src ? 'auto' : 'none'}
        aria-label="Hand embroidery by Sufiyana Threads artisans"
      />
      {unavailable ? null : (
        <button
          type="button"
          className={`${styles.play} ${playing ? '' : styles.playStart}`}
          onClick={toggle}
          aria-label={playing ? 'Pause the hand embroidery film' : 'Play the hand embroidery film'}
          title={playing ? 'Pause the hand embroidery film' : 'Play the hand embroidery film'}
          data-testid="button-home-film-toggle"
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>
      )}
    </div>
  );
}
