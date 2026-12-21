'use client';

import { useState } from 'react';
import Link from 'next/link';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import { collectionReviewSubheading } from '@/lib/collection-page';
import styles from './CollectionReviews.module.css';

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
 * Customer reviews on a collection page: one quote at a time with stars,
 * reviewer, month, and the reviewed piece's photo, name and Urdu spelling.
 * This collection's reviews come first, then the newest from across the shop.
 * Quotes share one grid cell so the section keeps the tallest quote's height.
 */
export default function CollectionReviews({ reviews = [], collectionName = '' }) {
  const [index, setIndex] = useState(0);
  const total = reviews.length;
  const current = total > 0 ? Math.min(index % total, total - 1) : 0;
  const ownCount = reviews.filter((review) => review.fromCollection).length;
  const subheading = collectionReviewSubheading({ ownCount, total });

  const step = (delta) => {
    setIndex((value) => (value + delta + total) % total);
  };

  return (
    <section className={styles.band} aria-labelledby="collection-reviews-heading">
      <div className={styles.inner}>
        <h2 id="collection-reviews-heading" className={styles.heading}>
          Customer reviews
        </h2>
        {subheading ? <p className={styles.subheading}>{subheading}</p> : null}

        {total === 0 ? (
          <p className={styles.empty}>
            No reviews of {collectionName || 'this collection'} pieces yet.
          </p>
        ) : (
          <div className={styles.quote}>
            <div className={styles.stage}>
              {reviews.map((review, position) => {
                const active = position === current;
                const stars = starsFor(review.rating);
                const piece = review.piece;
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
                      {review.date ? <span> {review.date}</span> : null}
                    </p>
                    {piece ? (
                      <Link
                        href={piece.href}
                        className={styles.piece}
                        prefetch={false}
                        tabIndex={active ? 0 : -1}
                      >
                        {piece.thumbnail ? (
                          <span className={styles.pieceThumb}>
                            <ResponsiveImage
                              src={piece.thumbnail}
                              alt=""
                              fill
                              sizes="48px"
                              className={styles.pieceImage}
                            />
                          </span>
                        ) : null}
                        <span className={styles.pieceInfo}>
                          <span className={styles.pieceNameRow}>
                            <span className={styles.pieceName}>{piece.name}</span>
                            {piece.urdu ? (
                              <span className={styles.pieceUrdu} lang="ur" dir="rtl">
                                {piece.urdu}
                              </span>
                            ) : null}
                          </span>
                          <span className={styles.pieceCollection}>
                            {review.fromCollection ? 'From this collection' : piece.collectionName}
                          </span>
                        </span>
                      </Link>
                    ) : null}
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
        )}
      </div>
    </section>
  );
}
