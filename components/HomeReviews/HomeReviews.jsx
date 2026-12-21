'use client';

import ReviewCarousel from '@/components/ReviewCarousel/ReviewCarousel';
import styles from './HomeReviews.module.css';

/**
 * Home Customer reviews band: the shared quote carousel with the date and SKU
 * under each quote. Reviews arrive from the store's review route joined to the
 * catalog; no review text is committed to this repository.
 */
export default function HomeReviews({ reviews = [] }) {
  return (
    <ReviewCarousel
      sectionClassName={styles.band}
      headingId="reviews-heading"
      heading="Customer reviews"
      headingClassName={styles.heading}
      reviews={reviews}
      emptyText="No reviews to show yet."
      meta={(review) => [review.date, review.productSku].filter(Boolean).join(', ')}
    />
  );
}
