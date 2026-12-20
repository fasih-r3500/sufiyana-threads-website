'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import styles from './HeroCarousel.module.css';

const AUTOPLAY_MS = 7000;

const PauseIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="13"
    height="13"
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
    width="13"
    height="13"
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

/**
 * Home hero: three full-bleed collection photo slides with the carousel's
 * seven-second autoplay, arrows, slide dots and pause control in a white row
 * along the bottom of the photo. Slide words are code; photos and the sale
 * price come from the store through the server-built slide data.
 */
export default function HeroCarousel({ slides = [] }) {
  const [index, setIndex] = useState(0);
  const [animate, setAnimate] = useState(false);
  const [paused, setPaused] = useState(false);

  const total = slides.length;
  const current = Math.min(index, Math.max(0, total - 1));

  const go = useCallback(
    (next) => {
      if (total < 2) return;
      const normalized = ((next % total) + total) % total;
      if (normalized === current) return;
      setIndex(normalized);
      setAnimate(true);
    },
    [current, total],
  );

  useEffect(() => {
    if (paused || total < 2) return undefined;
    const timer = window.setTimeout(() => go(current + 1), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [current, paused, go, total]);

  if (total === 0) return null;

  const slide = slides[current];
  const firstSlidePhoto = current === 0 && !animate;
  const phoneSource =
    slide.phoneSrc && slide.phoneSrc !== slide.wideSrc
      ? [{ src: slide.phoneSrc, media: '(max-width: 640px)' }]
      : undefined;

  return (
    <section
      className={styles.section}
      aria-label="Featured collections"
      aria-roledescription="carousel"
    >
      <div
        key={current}
        className={`${styles.slide} ${animate ? styles.entering : ''}`}
        aria-roledescription="slide"
        aria-label={`${current + 1} of ${total}: ${slide.heading}`}
      >
        <div className={styles.photo}>
          <ResponsiveImage
            src={slide.wideSrc}
            artSources={phoneSource}
            defaultMedia={phoneSource ? '(min-width: 641px)' : undefined}
            alt=""
            fill
            sizes="100vw"
            className={styles.photoImage}
            localDerivatives
            preload={firstSlidePhoto}
            loading="eager"
            fetchPriority={firstSlidePhoto ? 'high' : 'auto'}
          />
        </div>
        <div className={styles.topShade} aria-hidden="true" />
        <div className={styles.bottomShade} aria-hidden="true" />

        <div className={styles.text}>
          {slide.tag ? <span className={styles.tag}>{slide.tag}</span> : null}
          <h1 className={styles.heading}>{slide.heading}</h1>
          <p className={styles.line}>{slide.line}</p>
          <Link href={slide.href} className={styles.cta} prefetch={false}>
            {slide.cta}
          </Link>
        </div>

        <div className={styles.controls} role="group" aria-label="Carousel controls">
          <button
            className={styles.arrow}
            type="button"
            aria-label="Previous slide"
            onClick={() => go(current - 1)}
          >
            ‹
          </button>
          <div className={styles.dots} role="group" aria-label="Choose a slide">
            {slides.map((entry, i) => (
              <button
                key={entry.id}
                className={`${styles.dot} ${i === current ? styles.activeDot : ''}`}
                type="button"
                aria-label={`Go to slide ${i + 1}: ${entry.heading}`}
                aria-current={i === current ? 'true' : undefined}
                onClick={() => go(i)}
              />
            ))}
          </div>
          <button
            className={styles.arrow}
            type="button"
            aria-label="Next slide"
            onClick={() => go(current + 1)}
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
      </div>
    </section>
  );
}
