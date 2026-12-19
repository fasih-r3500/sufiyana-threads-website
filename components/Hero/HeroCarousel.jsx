'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import useDeferredVideo from '@/components/Motion/useDeferredVideo';
import { NEUTRAL_BLUR } from '@/lib/blur';
import SeasonEndSlide from './SeasonEndSlide';
import styles from './HeroCarousel.module.css';

const AUTOPLAY_MS = 7000;

const PauseIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="14" y="3" width="5" height="18" rx="1" />
    <rect x="5" y="3" width="5" height="18" rx="1" />
  </svg>
);

const PlayIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polygon points="6 3 20 12 6 21 6 3" />
  </svg>
);

const HERO_POSTER = '/videos/main-brand-hero-poster.webp';

const BRAND_SOURCES = [
  { src: '/videos/hero-720w.webm', type: 'video/webm', media: 'mobile' },
  { src: '/videos/hero-720w.mp4', type: 'video/mp4', media: 'mobile' },
  { src: '/videos/hero-720.webm', type: 'video/webm', media: 'desktop' },
  { src: '/videos/hero-720.mp4', type: 'video/mp4', media: 'desktop' },
];

const MODEST_SOURCES = [{ src: '/videos/modest-hero-montage.mp4', type: 'video/mp4' }];

function BrandFilmSlide({ total, title }) {
  const { videoRef, src, mode, playing, toggle, onPlay, onPause } = useDeferredVideo({
    candidates: BRAND_SOURCES,
  });

  return (
    <div
      className={`${styles.slide} ${styles.video}`}
      aria-roledescription="slide"
      aria-label={`1 of ${total}: ${title}`}
    >
      <div className={styles.background} aria-hidden="true">
        {/* The poster is the LCP candidate: a real, preloaded image paints it
            fast, and the film paints over it when it starts. */}
        <ResponsiveImage
          src={HERO_POSTER}
          alt=""
          fill
          sizes="100vw"
          className={styles.backgroundImage}
          localDerivatives
          preload
          loading="eager"
          fetchPriority="high"
          blurDataURL={NEUTRAL_BLUR}
        />
        <video
          ref={videoRef}
          className={styles.backgroundImage}
          src={src ?? undefined}
          onPlay={onPlay}
          onPause={onPause}
          loop
          muted
          playsInline
          preload="none"
        />
      </div>
      <div className={styles.shade} aria-hidden="true" />
      {mode === 'manual' ? (
        <button
          type="button"
          className={styles.filmControl}
          aria-label={playing ? 'Pause brand film' : 'Play brand film'}
          title={playing ? 'Pause brand film' : 'Play brand film'}
          onClick={toggle}
          data-testid="button-brand-film-toggle"
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
          <span>{playing ? 'Pause film' : 'Play film'}</span>
        </button>
      ) : null}
      <div className={styles.content}>
        <span className={styles.eyebrow}>Handcrafted in Pakistan</span>
        <h1 className={styles.heading}>
          <span>Every Stitch</span>
          <span>
            <br />
            Tells a Story
          </span>
        </h1>
        <p className={styles.tagline}>
          Hand embroidery by skilled women artisans in village communities, made with care, one
          piece at a time.
        </p>
        <div className={styles.buttons}>
          <Link href="/shop" className={styles.btnPrimary} prefetch={false}>
            Explore Handcrafted Pieces
          </Link>
        </div>
      </div>
    </div>
  );
}

function ModestFilmSlide({ total, title }) {
  const { videoRef, src, mode, playing, toggle, onPlay, onPause } = useDeferredVideo({
    candidates: MODEST_SOURCES,
  });

  return (
    <div
      className={`${styles.slide} ${styles.panels} ${styles.modest}`}
      aria-roledescription="slide"
      aria-label={`3 of ${total}: ${title}`}
    >
      <div className={styles.background} aria-hidden="true">
        <div className={styles.panels}>
          <div className={styles.frame}>
            <video
              ref={videoRef}
              src={src ?? undefined}
              onPlay={onPlay}
              onPause={onPause}
              loop
              muted
              playsInline
              preload="none"
              poster="/videos/modest-hero-montage-poster.jpg"
            />
          </div>
        </div>
      </div>
      <div className={styles.shade} aria-hidden="true" />
      {mode === 'manual' ? (
        <button
          type="button"
          className={styles.filmControl}
          aria-label={playing ? 'Pause Modest Collection film' : 'Play Modest Collection film'}
          title={playing ? 'Pause Modest Collection film' : 'Play Modest Collection film'}
          onClick={toggle}
          data-testid="button-modest-film-toggle"
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
          <span>{playing ? 'Pause film' : 'Play film'}</span>
        </button>
      ) : null}
      <div className={styles.content}>
        <span className={styles.eyebrow}>Introducing</span>
        <h1 className={styles.heading}>
          <span>The Modest</span>
          <span>
            <br />
            Collection
          </span>
        </h1>
        <p className={styles.tagline}>
          Handmade hijabs and abayas, detailed with delicate embroidery and crafted for everyday
          elegance.
        </p>
        <div className={styles.buttons}>
          <Link href="/MD" className={styles.btnPrimary} prefetch={false}>
            Shop Modest
          </Link>
          <Link href="/shop" className={styles.btnSecondary} prefetch={false}>
            Browse All Styles
          </Link>
        </div>
      </div>
    </div>
  );
}

/**
 * Home hero carousel: three slides (brand film, Season End Sale, Modest
 * Collection), autoplaying with dot / arrow / pause controls, matching the live
 * storefront.
 */
export default function HeroCarousel({ salePieces = [] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const slideTitles = useMemo(
    () => ['Every Stitch Tells a Story', 'Up to 50% OFF', 'The Modest Collection'],
    [],
  );

  const total = slideTitles.length;

  const go = useCallback(
    (next) => {
      setIndex(((next % total) + total) % total);
    },
    [total],
  );

  useEffect(() => {
    if (paused) return undefined;
    const timer = window.setTimeout(() => go(index + 1), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [index, paused, go]);

  const isSummer = index === 1;

  return (
    <section
      className={`${styles.section} ${isSummer ? styles.summerSection : ''}`}
      aria-label="Featured collections"
      aria-roledescription="carousel"
    >
      {index === 0 ? <BrandFilmSlide total={total} title={slideTitles[0]} /> : null}

      {index === 1 ? (
        <div className={styles.slide} aria-roledescription="slide" aria-label={`2 of ${total}: ${slideTitles[1]}`}>
          <SeasonEndSlide pieces={salePieces} />
        </div>
      ) : null}

      {index === 2 ? <ModestFilmSlide total={total} title={slideTitles[2]} /> : null}

      <div className={styles.controls} role="group" aria-label="Carousel controls">
        <button
          className={styles.arrow}
          type="button"
          aria-label="Previous slide"
          onClick={() => go(index - 1)}
        >
          ‹
        </button>
        <div className={styles.dots} role="group" aria-label="Choose a slide">
          {slideTitles.map((title, i) => (
            <button
              key={title}
              className={`${styles.dot} ${i === index ? styles.activeDot : ''}`}
              type="button"
              aria-label={`Go to slide ${i + 1}: ${title}`}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => go(i)}
            />
          ))}
        </div>
        <button
          className={styles.arrow}
          type="button"
          aria-label="Next slide"
          onClick={() => go(index + 1)}
        >
          ›
        </button>
        <button
          className={styles.pauseButton}
          type="button"
          aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}
          title={paused ? 'Play slideshow' : 'Pause slideshow'}
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? <PlayIcon /> : <PauseIcon />}
        </button>
      </div>
    </section>
  );
}
