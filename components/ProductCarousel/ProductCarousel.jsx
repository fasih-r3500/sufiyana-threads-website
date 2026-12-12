'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ProductCard from '@/components/ProductCard/ProductCard';
import SectionHeading from '@/components/SectionHeading/SectionHeading';
import styles from './ProductCarousel.module.css';

const Chevron = ({ direction }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="17"
    height="17"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={direction === 'left' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} />
  </svg>
);

function slidesPerViewFor(width) {
  if (width <= 700) return 2;
  if (width <= 1100) return 3;
  return 4;
}

/**
 * Horizontal product carousel used by the home "Featured" and "New arrivals"
 * blocks. Slides move one card at a time; the progress row reports the current
 * position against the number of pieces, matching the live storefront.
 */
export default function ProductCarousel({
  products = [],
  eyebrow,
  heading,
  hint,
  ariaLabel,
  nextLabel,
  prevLabel,
}) {
  const [index, setIndex] = useState(0);
  const [perView, setPerView] = useState(4);
  const dragStart = useRef(null);

  useEffect(() => {
    const update = () => setPerView(slidesPerViewFor(window.innerWidth));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const maxIndex = Math.max(0, products.length - perView);
  // Clamp on read: resizing the window can reduce the number of positions, and
  // the stored index must never point past the last one.
  const currentIndex = Math.min(index, maxIndex);

  const move = useCallback(
    (delta) => {
      setIndex(Math.min(Math.max(currentIndex + delta, 0), maxIndex));
    },
    [currentIndex, maxIndex],
  );

  const offset = useMemo(() => -(currentIndex * (100 / perView)), [currentIndex, perView]);

  if (products.length === 0) return null;

  const count = products.length;
  const progressWidth = count > 1 ? `${(currentIndex / (count - 1)) * 100}%` : '100%';

  const handlePointerDown = (event) => {
    dragStart.current = event.clientX;
  };

  const handlePointerUp = (event) => {
    if (dragStart.current == null) return;
    const delta = event.clientX - dragStart.current;
    dragStart.current = null;
    if (Math.abs(delta) < 40) return;
    move(delta < 0 ? 1 : -1);
  };

  return (
    <section className={styles.section} aria-label={ariaLabel}>
      <SectionHeading eyebrow={eyebrow} heading={heading} marginBottom="1rem" variant="collection" />

      <div className={styles.carouselHeader}>
        <p className={styles.carouselHint}>{hint}</p>
        <div className={styles.controls} aria-label={`${ariaLabel} carousel controls`}>
          <button type="button" className={styles.arrowButton} aria-label={prevLabel} onClick={() => move(-1)}>
            <Chevron direction="left" />
          </button>
          <button type="button" className={styles.arrowButton} aria-label={nextLabel} onClick={() => move(1)}>
            <Chevron direction="right" />
          </button>
        </div>
      </div>

      <div
        className={styles.viewport}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragStart.current = null;
        }}
      >
        <div className={styles.container} style={{ transform: `translate3d(${offset}%, 0, 0)` }}>
          {products.map((product) => (
            <div key={product.sku} className={styles.slide}>
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      </div>

      <div className={styles.progressRow}>
        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-label={`${ariaLabel} carousel progress`}
          aria-valuemin={1}
          aria-valuemax={count}
          aria-valuenow={currentIndex + 1}
        >
          <span className={styles.progressBar} style={{ width: progressWidth }} />
        </div>
        <span className={styles.progressLabel}>
          {currentIndex + 1} / {count}
        </span>
      </div>
    </section>
  );
}
