'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import { phoneCropProps } from '@/lib/media';
import styles from './HeroCarousel.module.css';

const AUTOPLAY_MS = 7000;

/**
 * Home hero: three full-bleed collection photo slides with the carousel's
 * seven-second autoplay, arrows and slide dots in a white row along the bottom
 * of the photo. Photos, words, links and order arrive in the server-built
 * slide data (lib/hero.js).
 */
export default function HeroCarousel({ slides = [] }) {
  const [index, setIndex] = useState(0);
  const [animate, setAnimate] = useState(false);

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
    if (total < 2) return undefined;
    const timer = window.setTimeout(() => go(current + 1), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [current, go, total]);

  if (total === 0) return null;

  const slide = slides[current];
  const firstSlidePhoto = current === 0 && !animate;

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
            {...phoneCropProps({ src: slide.wideSrc, phoneSrc: slide.phoneSrc }, 640)}
            alt={slide.alt}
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
          {slide.line ? <p className={styles.line}>{slide.line}</p> : null}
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
        </div>
      </div>
    </section>
  );
}
