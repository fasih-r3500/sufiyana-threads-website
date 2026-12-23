'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import styles from './ReviewCarousel.module.css';

// The stage animates its height over the slide fade and rise. The clear delay
// covers the 0.28 s ease transition in the CSS module so auto height returns
// once the move has finished.
const HEIGHT_CLEAR_DELAY_MS = 300;

function clearStageHeight(stage) {
  if (!stage) return;
  stage.style.transition = '';
  stage.style.height = '';
}

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const Chevron = ({ direction }) => (
  <svg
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

function starsFor(rating) {
  return '★★★★★'.slice(0, Math.max(0, Math.min(5, rating || 0)));
}

/**
 * Customer reviews carousel shared by the home and collection bands: one large
 * quote at a time with previous and next controls. The active quote stays in
 * normal flow so the stage hugs its height at rest; inactive quotes are stacked
 * out of flow and hidden. Stepping animates the stage height to the next active
 * quote, matching the quote fade and 8 px rise, then returns to auto height so
 * resize, font load, zoom and orientation always measure the active quote.
 * Callers pass the heading, empty copy and optional piece block; no review text
 * is committed to this repository.
 */
export default function ReviewCarousel({
  sectionClassName = '',
  innerClassName = '',
  headingId,
  heading,
  headingClassName = '',
  subheading = '',
  quoteClassName = '',
  emptyClassName = '',
  reviews = [],
  emptyText,
  meta,
  renderPiece = null,
}) {
  const [index, setIndex] = useState(0);
  const stageRef = useRef(null);
  const slideRefs = useRef([]);
  const currentRef = useRef(0);
  const pendingHeightRef = useRef(false);
  const clearTimerRef = useRef(null);
  const total = reviews.length;
  const current = total > 0 ? Math.min(index % total, total - 1) : 0;
  useIsomorphicLayoutEffect(() => {
    currentRef.current = current;
  }, [current]);

  const step = (delta) => {
    if (total < 2) return;
    const next = (current + delta + total) % total;
    const stage = stageRef.current;
    const reduce =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    clearTimeout(clearTimerRef.current);
    clearTimerRef.current = null;

    if (!stage || reduce) {
      pendingHeightRef.current = false;
      clearStageHeight(stage);
      setIndex(next);
      return;
    }

    // Freeze the stage at its currently rendered height, including mid-flight
    // of an earlier step, before moving the next quote into normal flow.
    const startHeight = stage.getBoundingClientRect().height;
    stage.style.transition = 'none';
    stage.style.height = `${startHeight}px`;
    // Flush twice: commit the frozen height without a transition, then restore
    // the transition so the target height set after render animates from it.
    void stage.offsetHeight;
    stage.style.transition = '';
    void stage.offsetHeight;

    pendingHeightRef.current = true;
    setIndex(next);
  };

  useIsomorphicLayoutEffect(() => {
    if (!pendingHeightRef.current) return;
    pendingHeightRef.current = false;
    const stage = stageRef.current;
    const activeSlide = slideRefs.current[current];
    if (!stage || !activeSlide) return;

    const targetHeight = activeSlide.getBoundingClientRect().height;
    stage.style.height = `${targetHeight}px`;
    clearTimerRef.current = setTimeout(() => {
      clearTimerRef.current = null;
      clearStageHeight(stageRef.current);
    }, HEIGHT_CLEAR_DELAY_MS);
  }, [current]);

  // Width changes, zoom, orientation and font swaps can change the active quote
  // while a step is animating; keep the held height pointed at the measured quote.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let cancelled = false;

    const remeasure = () => {
      if (cancelled) return;
      const currentStage = stageRef.current;
      const activeSlide = slideRefs.current[currentRef.current];
      if (!currentStage || !activeSlide) return;
      if (!currentStage.style.height) return;
      const targetHeight = activeSlide.getBoundingClientRect().height;
      const heldHeight = Number.parseFloat(currentStage.style.height);
      if (!Number.isFinite(heldHeight) || Math.abs(heldHeight - targetHeight) > 0.5) {
        currentStage.style.height = `${targetHeight}px`;
        clearTimeout(clearTimerRef.current);
        clearTimerRef.current = setTimeout(() => {
          clearTimerRef.current = null;
          clearStageHeight(stageRef.current);
        }, HEIGHT_CLEAR_DELAY_MS);
      }
    };

    let observer = null;
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(remeasure);
      for (const node of slideRefs.current.slice(0, reviews.length)) {
        if (node) observer.observe(node);
      }
    }
    window.addEventListener('resize', remeasure);
    window.addEventListener('orientationchange', remeasure);
    window.visualViewport?.addEventListener('resize', remeasure);

    const fonts = document.fonts;
    const onFontsDone = () => remeasure();
    fonts?.addEventListener?.('loadingdone', onFontsDone);
    if (fonts?.ready?.then) fonts.ready.then(remeasure).catch(() => {});

    return () => {
      cancelled = true;
      observer?.disconnect();
      window.removeEventListener('resize', remeasure);
      window.removeEventListener('orientationchange', remeasure);
      window.visualViewport?.removeEventListener('resize', remeasure);
      fonts?.removeEventListener?.('loadingdone', onFontsDone);
    };
  }, [reviews]);

  // If the visitor switches to reduced motion mid-step, finish the switch now.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => {
      if (!query.matches) return;
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
      pendingHeightRef.current = false;
      clearStageHeight(stageRef.current);
    };
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);

  useEffect(
    () => () => {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    },
    [],
  );

  return (
    <section className={sectionClassName || undefined} aria-labelledby={headingId}>
      <div className={`${styles.inner} ${innerClassName}`.trim()}>
        <h2 id={headingId} className={`${styles.heading} ${headingClassName}`.trim()}>
          {heading}
        </h2>
        {subheading ? <p className={styles.subheading}>{subheading}</p> : null}

        {total > 0 ? (
          <div className={`${styles.quote} ${quoteClassName}`.trim()}>
            <div ref={stageRef} className={styles.stage}>
              {reviews.map((review, position) => {
                const active = position === current;
                const stars = starsFor(review.rating);
                const metaText = typeof meta === 'function' ? meta(review) : '';
                const piece = typeof renderPiece === 'function' ? renderPiece(review, active) : null;
                return (
                  <div
                    key={review.id ?? `${review.author}-${position}`}
                    ref={(node) => {
                      slideRefs.current[position] = node;
                    }}
                    className={`${styles.slide} ${active ? styles.slideActive : ''}`}
                    aria-hidden={!active}
                  >
                    {stars ? (
                      <div
                        className={styles.stars}
                        role="img"
                        aria-label={`${review.rating} out of 5 stars`}
                      >
                        {stars}
                      </div>
                    ) : null}
                    <blockquote className={styles.text}>{`\u201c${review.comment}\u201d`}</blockquote>
                    <p className={styles.by}>
                      {review.author}
                      {metaText ? <span> {metaText}</span> : null}
                    </p>
                    {piece}
                  </div>
                );
              })}
            </div>

            {total > 1 ? (
              <div className={styles.nav}>
                <button
                  type="button"
                  className={styles.arrow}
                  aria-label="Previous review"
                  onClick={() => step(-1)}
                >
                  <Chevron direction="left" />
                </button>
                <span className={styles.count} aria-live="polite">
                  {current + 1} of {total}
                </span>
                <button
                  type="button"
                  className={styles.arrow}
                  aria-label="Next review"
                  onClick={() => step(1)}
                >
                  <Chevron direction="right" />
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <p className={`${styles.empty} ${emptyClassName}`.trim()}>{emptyText}</p>
        )}
      </div>
    </section>
  );
}
