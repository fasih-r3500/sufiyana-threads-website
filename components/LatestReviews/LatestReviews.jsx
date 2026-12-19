'use client';

import { useRef } from 'react';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import Link from 'next/link';
import SectionHeading from '@/components/SectionHeading/SectionHeading';
import styles from './LatestReviews.module.css';
import cardStyles from './ReviewCards.module.css';

function StarRow({ rating }) {
  const stars = '★★★★★'.slice(0, Math.max(0, Math.min(5, rating)));
  return (
    <span className={cardStyles.stars} aria-label={`${rating} out of 5 stars`}>
      {stars}
    </span>
  );
}

/**
 * "Words worth sharing" — horizontally scrolling customer review cards with the
 * live storefront's arrow controls.
 */
export default function LatestReviews({ reviews = [] }) {
  const trackRef = useRef(null);

  if (reviews.length === 0) {
    return (
      <section className={styles.section} aria-label="Latest customer reviews">
        <div className={styles.heading}>
          <SectionHeading
            eyebrow="From our customers"
            heading="Words Worth Sharing"
            marginBottom="0px"
            variant="collection"
          />
        </div>
        <p className={styles.message}>No reviews to show yet.</p>
      </section>
    );
  }

  const scroll = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * Math.round(track.clientWidth * 0.8), behavior: 'smooth' });
  };

  return (
    <section className={styles.section} aria-label="Latest customer reviews">
      <div className={styles.heading}>
        <SectionHeading
          eyebrow="From our customers"
          heading="Words Worth Sharing"
          marginBottom="0px"
          variant="collection"
        />
      </div>

      <div className={cardStyles.carousel} data-controls-placement="heading">
        <div className={cardStyles.controls}>
          <button type="button" aria-label="Previous reviews" onClick={() => scroll(-1)}>
            ←
          </button>
          <button type="button" aria-label="Next reviews" onClick={() => scroll(1)}>
            →
          </button>
        </div>

        <div
          className={cardStyles.track}
          ref={trackRef}
          tabIndex={0}
          aria-label="Customer review cards, scroll to see more"
        >
          {reviews.map((review) => (
            <article key={review.id} className={cardStyles.card}>
              {review.href ? (
                <Link href={review.href} className={cardStyles.imageLink} prefetch={false}>
                  {review.image ? (
                    <ResponsiveImage
                      src={review.image}
                      alt={review.productSku}
                      width={480}
                      height={640}
                      sizes="(max-width: 640px) 86vw, 39vw"
                    />
                  ) : (
                    <span className={cardStyles.noImage} aria-hidden="true">
                      ✦
                    </span>
                  )}
                </Link>
              ) : null}
              <div className={cardStyles.copy}>
                <StarRow rating={review.rating} />
                <p className={cardStyles.comment}>“{review.comment}”</p>
                <p className={cardStyles.byline}>
                  {review.author}
                  <span> · {review.date}</span>
                </p>
                {review.href ? (
                  <Link href={review.href} className={cardStyles.product} prefetch={false}>
                    View {review.productSku} →
                  </Link>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
