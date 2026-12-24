'use client';

import Link from 'next/link';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import ReviewCarousel from '@/components/ReviewCarousel/ReviewCarousel';
import { collectionReviewSubheading } from '@/lib/collection-page';
import styles from './CollectionReviews.module.css';

/**
 * Customer reviews on a collection page: the shared quote carousel with the
 * reviewed piece's photo, name and Urdu spelling under each quote. This
 * collection's reviews come first, then the newest from across the shop.
 */
export default function CollectionReviews({ reviews = [], collectionName = '' }) {
  const ownCount = reviews.filter((review) => review.fromCollection).length;
  const subheading = collectionReviewSubheading({ ownCount, total: reviews.length });

  return (
    <ReviewCarousel
      sectionClassName={styles.band}
      innerClassName={styles.inner}
      headingId="collection-reviews-heading"
      heading="Customer reviews"
      subheading={subheading}
      quoteClassName={styles.quote}
      emptyClassName={styles.empty}
      reviews={reviews}
      emptyText={`No reviews of ${collectionName || 'this collection'} pieces yet.`}
      meta={(review) => review.date}
      renderPiece={(review, active) => {
        const piece = review.piece;
        if (!piece) return null;
        return (
          <Link
            href={piece.href}
            draggable={false}
            className={styles.piece}
            prefetch={false}
            tabIndex={active ? 0 : -1}
          >
            {piece.thumbnail ? (
              <span className={styles.pieceThumb}>
                <ResponsiveImage
                  src={piece.thumbnail}
                  draggable={false}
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
        );
      }}
    />
  );
}
