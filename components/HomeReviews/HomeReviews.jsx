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

/**
 * Customer reviews: one large quote at a time with previous and next
 * controls. Reviews arrive from the store's review route joined to the
 * catalog; no review text is committed to this repository.
 */
export default function HomeReviews({ reviews = [] }) {
  const [index, setIndex] = useState(0);
  const total = reviews.length;
  const current = total > 0 ? Math.min(index % total, total - 1) : 0;
  const review = total > 0 ? reviews[current] : null;
  const stars = review ? '★★★★★'.slice(0, Math.max(0, Math.min(5, review.rating || 0))) : '';
  const meta = review ? [review.date, review.productSku].filter(Boolean).join(', ') : '';

  return (
    <section className={styles.band} aria-labelledby="reviews-heading">
      <div className={styles.inner}>
        <h2 id="reviews-heading" className={styles.heading}>
          Customer reviews
        </h2>

        {review ? (
          <div className={styles.quote}>
            {stars ? (
              <div className={styles.stars} aria-label={`${review.rating} out of 5 stars`}>
                {stars}
              </div>
            ) : null}
            <blockquote className={styles.text}>{`\u201c${review.comment}\u201d`}</blockquote>
            <p className={styles.by}>
              {review.author}
              {meta ? <span> {meta}</span> : null}
            </p>
            {total > 1 ? (
              <div className={styles.nav}>
                <button
                  type="button"
                  className={styles.arrow}
                  aria-label="Previous review"
                  onClick={() => setIndex((value) => (value - 1 + total) % total)}
                >
                  <Chevron direction="left" />
                </button>
                <span className={styles.count}>
                  {current + 1} of {total}
                </span>
                <button
                  type="button"
                  className={styles.arrow}
                  aria-label="Next review"
                  onClick={() => setIndex((value) => (value + 1) % total)}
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
