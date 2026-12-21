'use client';

import { useState } from 'react';
import styles from './HomeReviews.module.css';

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
 * Customer reviews: one large quote at a time with previous and next
 * controls. All quotes share one grid cell so the section keeps the tallest
 * quote's height and never resizes between reviews; the active quote fades in
 * while the others stay hidden. Reviews arrive from the store's review route
 * joined to the catalog; no review text is committed to this repository.
 */
export default function HomeReviews({ reviews = [] }) {
  const [index, setIndex] = useState(0);
  const total = reviews.length;
  const current = total > 0 ? Math.min(index % total, total - 1) : 0;

  const step = (delta) => {
    setIndex((value) => (value + delta + total) % total);
  };

  return (
    <section className={styles.band} aria-labelledby="reviews-heading">
      <div className={styles.inner}>
        <h2 id="reviews-heading" className={styles.heading}>
          Customer reviews
        </h2>

        {total > 0 ? (
          <div className={styles.quote}>
            <div className={styles.stage}>
              {reviews.map((review, position) => {
                const active = position === current;
                const stars = starsFor(review.rating);
                const meta = [review.date, review.productSku].filter(Boolean).join(', ');
                return (
                  <div
                    key={review.id ?? `${review.author}-${position}`}
                    className={`${styles.slide} ${active ? styles.slideActive : ''}`}
                    aria-hidden={!active}
                  >
                    {stars ? (
                      <div
                        className={styles.stars}
                        aria-label={`${review.rating} out of 5 stars`}
                      >
                        {stars}
                      </div>
                    ) : null}
                    <blockquote className={styles.text}>{`\u201c${review.comment}\u201d`}</blockquote>
                    <p className={styles.by}>
                      {review.author}
                      {meta ? <span> {meta}</span> : null}
                    </p>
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
          <p className={styles.empty}>No reviews to show yet.</p>
        )}
      </div>
    </section>
  );
}
