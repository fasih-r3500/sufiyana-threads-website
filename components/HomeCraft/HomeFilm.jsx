'use client';

import useDeferredVideo from '@/components/Motion/useDeferredVideo';
import styles from './HomeCraft.module.css';

const POSTER = '/videos/main-brand-hero-poster.webp';

const FILM_SOURCES = [
  { src: '/videos/hero-720w.webm', type: 'video/webm', media: 'mobile' },
  { src: '/videos/hero-720w.mp4', type: 'video/mp4', media: 'mobile' },
  { src: '/videos/hero-720.webm', type: 'video/webm', media: 'desktop' },
  { src: '/videos/hero-720.mp4', type: 'video/mp4', media: 'desktop' },
];

/**
 * Framed hand embroidery film inside How each piece is made. The film starts
 * after load plus idle on a fast desktop; phones, slow connections and reduced
 * motion keep the poster with a play control, as the About film does.
 */
export default function HomeFilm() {
  const { videoRef, src, mode, playing, toggle, onPlay, onPause } = useDeferredVideo({
    candidates: FILM_SOURCES,
  });

  return (
    <div className={styles.frame}>
      <video
        ref={videoRef}
        className={styles.video}
        src={src ?? undefined}
        poster={POSTER}
        onPlay={onPlay}
        onPause={onPause}
        loop
        muted
        playsInline
        preload="none"
        aria-label="Hand embroidery by Sufiyana Threads artisans"
      />
      {mode === 'manual' ? (
        <button
          type="button"
          className={`${styles.play} ${playing ? '' : styles.playStart}`}
          onClick={toggle}
          aria-label={playing ? 'Pause the hand embroidery film' : 'Play the hand embroidery film'}
          title={playing ? 'Pause the hand embroidery film' : 'Play the hand embroidery film'}
          data-testid="button-home-film-toggle"
        >
          {playing ? (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
            </svg>
          )}
        </button>
      ) : null}
    </div>
  );
}
