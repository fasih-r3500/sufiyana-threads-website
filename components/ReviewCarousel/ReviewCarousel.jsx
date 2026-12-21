'use client';

import { useState } from 'react';
import styles from './ReviewCarousel.module.css';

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
 * quote at a time with previous and next controls. All quotes share one grid cell
 * so the section keeps the tallest quote's height and never resizes between
 * reviews; the active quote fades in while the others stay hidden. Callers pass
 * the heading, empty copy and optional piece block; no review text is committed
 * to this repository.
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
  const total = reviews.length;
  const current = total > 0 ? Math.min(index % total, total - 1) : 0;

  const step = (delta) => {
    setIndex((value) => (value + delta + total) % total);
  };

  return (
    <section className={sectionClassName || undefined} aria-labelledby={headingId}>
      <div className={`${styles.inner} ${innerClassName}`.trim()}>
        <h2 id={headingId} className={`${styles.heading} ${headingClassName}`.trim()}>
          {heading}
        </h2>
        {subheading ? <p className={styles.subheading}>{subheading}</p> : null}

        {total > 0 ? (
          <div className={`${styles.quote} ${quoteClassName}`.trim()}>
            <div className={styles.stage}>
              {reviews.map((review, position) => {
                const active = position === current;
                const stars = starsFor(review.rating);
                const metaText = typeof meta === 'function' ? meta(review) : '';
                const piece = typeof renderPiece === 'function' ? renderPiece(review, active) : null;
                return (
                  <div
                    key={review.id ?? `${review.author}-${position}`}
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
