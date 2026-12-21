'use client';

import ProductCard from '@/components/ProductCard/ProductCard';
import useProgressiveRail from '@/components/Rail/useProgressiveRail';
import {
  COLLECTION_BATCH_SIZE,
  COLLECTION_INITIAL_PIECES,
} from '@/lib/home-constants';
import styles from './HomeCollections.module.css';

const PIECE_SIZES =
  '(max-width: 767px) 44vw, (min-width: 1280px) 198px, calc((100vw - 128px) / 6)';

export default function PieceRail({ items = [], name }) {
  const { railRef, visible, onScroll } = useProgressiveRail({
    total: items.length,
    initial: COLLECTION_INITIAL_PIECES,
    batch: COLLECTION_BATCH_SIZE,
  });

  if (items.length === 0) return null;

  return (
    <div
      ref={railRef}
      className={styles.pieces}
      role="region"
      aria-label={`${name} pieces`}
      tabIndex={0}
      onScroll={onScroll}
    >
      {items.slice(0, visible).map((product) => (
        <div key={product.sku} className={styles.piece}>
          <ProductCard product={product} variant="home" sizes={PIECE_SIZES} />
        </div>
      ))}
    </div>
  );
}
