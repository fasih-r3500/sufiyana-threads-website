'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { formatPkr } from '@/lib/catalog';
import styles from './ProductCard.module.css';

const CartGlyph = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 4h2l2.1 10.1a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 1.9-1.4L20.5 8H6" />
    <circle cx="10" cy="19" r="1" />
    <circle cx="18" cy="19" r="1" />
  </svg>
);

/**
 * Storefront product card: sale badge, sold-out / made-to-order state, hover
 * switch to the second image where the payload carries one.
 *
 * The cart is out of scope for this port, so the add-to-cart affordance renders
 * with the live styling and no cart mutation (see the PR notes).
 */
export default function ProductCard({ product }) {
  const [primaryLoaded, setPrimaryLoaded] = useState(false);
  const [secondaryLoaded, setSecondaryLoaded] = useState(false);
  const primaryRef = useRef(null);
  const secondaryRef = useRef(null);

  // A cached image can finish loading before hydration, so `onLoad` never fires.
  useEffect(() => {
    if (primaryRef.current?.complete) setPrimaryLoaded(true);
    if (secondaryRef.current?.complete) setSecondaryLoaded(true);
  }, []);

  const href = `/${product.collectionId}/${product.sku}`;
  const secondaryImage = product.images[1] ?? null;
  const badge = product.discount != null ? `SALE \u00a0 ${product.discount}% OFF` : null;

  return (
    <article
      className={`${styles.card} ${secondaryImage && secondaryLoaded ? styles.secondaryReady : ''}`}
    >
      <div className={styles.imageWrap}>
        <Link href={href} className={styles.mediaLink} aria-label={product.title}>
          {product.thumbnail ? (
            <Image
              ref={primaryRef}
              src={product.thumbnail}
              alt={product.title}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 25vw"
              className={`${styles.image} ${styles.imagePrimary} ${primaryLoaded ? styles.imageLoaded : ''}`}
              onLoad={() => setPrimaryLoaded(true)}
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
        </Link>

        <button type="button" className={styles.addButton} aria-label={`Add ${product.title} to cart`}>
          <span className={styles.cartIcon} aria-hidden="true">
            <CartGlyph />
            <span className={styles.cartPlus}>+</span>
          </span>
        </button>
      </div>

      <Link href={href} className={styles.cardLink}>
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
