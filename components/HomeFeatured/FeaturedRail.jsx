'use client';

import ProductCard from '@/components/ProductCard/ProductCard';
import useProgressiveRail from '@/components/Rail/useProgressiveRail';
import { FEATURED_BATCH_SIZE, FEATURED_SIZE } from '@/lib/home-constants';
import styles from './HomeFeatured.module.css';

const CARD_SIZES =
  '(max-width: 767px) 44vw, (min-width: 1280px) 292px, calc((100vw - 112px) / 4)';

export default function FeaturedRail({ products = [], ariaLabel }) {
  const { railRef, visible, onScroll } = useProgressiveRail({
    total: products.length,
    initial: FEATURED_SIZE,
    batch: FEATURED_BATCH_SIZE,
  });

  return (
    <div
      ref={railRef}
      className={styles.rail}
      role="region"
      aria-label={ariaLabel}
      tabIndex={0}
      onScroll={onScroll}
    >
      {products.slice(0, visible).map((product) => (
        <div key={product.sku} className={styles.slide}>
          <ProductCard product={product} variant="home" sizes={CARD_SIZES} />
        </div>
      ))}
    </div>
  );
}
