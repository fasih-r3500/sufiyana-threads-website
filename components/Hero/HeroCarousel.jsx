'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useAutoplayVideo } from '@/components/Motion/useAutoplayAllowed';
import Image from 'next/image';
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

/**
 * Home hero carousel: three slides (brand film, Season End Sale, Modest
 * Collection), autoplaying with dot / arrow / pause controls, matching the live
 * storefront.
 */
const HERO_POSTER = '/videos/main-brand-hero-poster.jpg';

export default function HeroCarousel({ salePieces = [] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const brandVideo = useRef(null);
  const modestVideo = useRef(null);
  // Autoplay only when the connection can afford it; the poster is the first
  // paint either way.
  useAutoplayVideo(brandVideo, index === 0);
  useAutoplayVideo(modestVideo, index === 2);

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
      {/* The poster is the LCP candidate on this page: preload it, high priority,
          and let the video paint over it instead of loading a second copy. */}
      <link rel="preload" as="image" href={HERO_POSTER} fetchPriority="high" />

      {index === 0 ? (
        <div
          className={`${styles.slide} ${styles.video}`}
          aria-roledescription="slide"
          aria-label={`1 of ${total}: ${slideTitles[0]}`}
        >
          <div className={styles.background} aria-hidden="true">
            {/* The poster is the LCP candidate: a real, preloaded image paints it
                fast, and the film (poster="none", started programmatically) paints
                over it when its first frames are ready. */}
            <Image
              src={HERO_POSTER}
              alt=""
              fill
              sizes="100vw"
              className={styles.backgroundImage}
              preload
              fetchPriority="high"
              placeholder="blur"
              blurDataURL={NEUTRAL_BLUR}
            />
            <video
              ref={brandVideo}
              className={styles.backgroundImage}
              loop
              muted
              playsInline
              preload="none"
              poster={HERO_POSTER}
            >
              {/* Mobile gets the 720-wide encode; browsers pick one source each. */}
              <source src="/videos/hero-720w.webm" type="video/webm" media="(max-width: 768px)" />
              <source src="/videos/hero-720w.mp4" type="video/mp4" media="(max-width: 768px)" />
              <source src="/videos/hero-720.webm" type="video/webm" />
              <source src="/videos/hero-720.mp4" type="video/mp4" />
            </video>
          </div>
          <div className={styles.shade} aria-hidden="true" />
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
              <Link href="/shop" className={styles.btnPrimary}>
                Explore Handcrafted Pieces
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {index === 1 ? (
        <div className={styles.slide} aria-roledescription="slide" aria-label={`2 of ${total}: ${slideTitles[1]}`}>
          <SeasonEndSlide pieces={salePieces} />
        </div>
      ) : null}

      {index === 2 ? (
        <div
          className={`${styles.slide} ${styles.panels} ${styles.modest}`}
          aria-roledescription="slide"
          aria-label={`3 of ${total}: ${slideTitles[2]}`}
        >
          <div className={styles.background} aria-hidden="true">
            <div className={styles.panels}>
              <div className={styles.frame}>
                <video
                  ref={modestVideo}
                  loop
                  muted
                  playsInline
                  preload="none"
                  poster="/videos/modest-hero-montage-poster.jpg"
                >
                  <source src="/videos/modest-hero-montage.mp4" type="video/mp4" />
                </video>
              </div>
            </div>
          </div>
          <div className={styles.shade} aria-hidden="true" />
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
              <Link href="/MD" className={styles.btnPrimary}>
                Shop Modest
              </Link>
              <Link href="/shop" className={styles.btnSecondary}>
                Browse All Styles
              </Link>
            </div>
          </div>
        </div>
      ) : null}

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
