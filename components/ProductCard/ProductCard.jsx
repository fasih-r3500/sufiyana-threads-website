'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { productPath } from '@/lib/display';
import { formatPkr } from '@/lib/money';
import { NEUTRAL_BLUR } from '@/lib/blur';
import styles from './ProductCard.module.css';

/**
 * Storefront product card: sale badge, sold-out / made-to-order state, hover
 * switch to the second image where the payload carries one.
 */
export default function ProductCard({ product, priority = false, eager = false }) {
  const [primaryLoaded, setPrimaryLoaded] = useState(false);
  const [secondaryLoaded, setSecondaryLoaded] = useState(false);
  const primaryRef = useRef(null);
  const secondaryRef = useRef(null);

  // A cached image can finish loading before hydration, so `onLoad` never fires.
  useEffect(() => {
    if (primaryRef.current?.complete) setPrimaryLoaded(true);
    if (secondaryRef.current?.complete) setSecondaryLoaded(true);
  }, []);

  const href = productPath(product);
  const secondaryImage = product.images[1] ?? null;
  const badge = product.discount != null ? `SALE \u00a0 ${product.discount}% OFF` : null;
  const availability = product.soldOut
    ? 'Sold out'
    : product.madeToOrder && product.stock <= 0
      ? 'Made to order'
      : null;

  return (
    <article
      className={`${styles.card} ${secondaryImage && secondaryLoaded ? styles.secondaryReady : ''}`}
    >
      <div className={styles.imageWrap}>
        <Link href={href} className={styles.mediaLink} aria-label={product.title} prefetch={false}>
          {product.thumbnail ? (
            <Image
              ref={primaryRef}
              src={product.thumbnail}
              alt={product.title}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 25vw"
              className={`${styles.image} ${styles.imagePrimary} ${primaryLoaded ? styles.imageLoaded : ''}`}
              onLoad={() => setPrimaryLoaded(true)}
              placeholder="blur"
              blurDataURL={NEUTRAL_BLUR}
              // Only the first row of a collection is prioritised; everything
              // below the fold stays lazy.
              // One preloaded image per page (the first card); the rest of the
              // first row is eager without competing for the connect.
              preload={priority}
              loading={priority || eager ? 'eager' : 'lazy'}
              fetchPriority={priority || eager ? 'high' : 'auto'}
            />
          ) : null}
          {secondaryImage ? (
            <Image
              ref={secondaryRef}
              src={secondaryImage}
              alt=""
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 25vw"
              aria-hidden="true"
              className={`${styles.image} ${styles.imageSecondary} ${secondaryLoaded ? styles.imageLoaded : ''}`}
              onLoad={() => setSecondaryLoaded(true)}
            />
          ) : null}
          {badge ? <span className={styles.saleBadge}>{badge}</span> : null}
          {availability ? <span className={styles.customOrderBadge}>{availability}</span> : null}
        </Link>

        {/* Add-to-cart button: owned by the cart phase, which ships it with a working cart. */}
      </div>

      <Link href={href} className={styles.cardLink} prefetch={false}>
        <div className={styles.info}>
          <span className={styles.category}>{product.category}</span>
          <h3 className={styles.name}>{product.title}</h3>
          <p className={styles.price}>
            {product.onSale ? (
              <>
                <span className={styles.oldPrice}>{formatPkr(product.price)}</span>{' '}
                <span className={styles.salePrice}>{formatPkr(product.salePrice)}</span>
              </>
            ) : (
              formatPkr(product.price)
            )}
          </p>
        </div>
      </Link>
    </article>
  );
}
