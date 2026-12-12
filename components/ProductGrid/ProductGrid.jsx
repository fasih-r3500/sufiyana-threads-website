'use client';

import { useMemo, useState } from 'react';
import Reveal from '@/components/Reveal/Reveal';
import SectionHeading from '@/components/SectionHeading/SectionHeading';
import ProductCard from '@/components/ProductCard/ProductCard';
import styles from './ProductGrid.module.css';

const CATEGORIES = ['All', '3-PIECE-SUIT', '2-PIECE-SUIT'];
const ITEMS_PER_PAGE = 8;

/**
 * Category-filtered product grid with the live site's "Load More" pagination.
 * Used for the home "Our Products" block and the shop "All Products" block.
 */
export default function ProductGrid({
  products = [],
  eyebrow = 'Curated For You',
  heading = 'Our Products',
}) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [visibleCount, setVisibleCount] = useState(ITEMS_PER_PAGE);

  const filtered = useMemo(
    () =>
      activeCategory === 'All'
        ? products
        : products.filter((product) => product.category === activeCategory),
    [products, activeCategory],
  );

  const visibleProducts = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  return (
    <section className={styles.section}>
      <SectionHeading eyebrow={eyebrow} heading={heading} marginBottom="1rem" variant="collection" />

      <div className={styles.categories}>
        {CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => {
              setActiveCategory(category);
              setVisibleCount(ITEMS_PER_PAGE);
            }}
            className={`${styles.catBtn} ${activeCategory === category ? styles.catActive : ''}`}
          >
            {category}
          </button>
        ))}
      </div>

      {visibleProducts.length === 0 ? (
        <p className={styles.empty}>No products found in this category yet.</p>
      ) : (
        <div className={styles.grid}>
          {visibleProducts.map((product, index) => (
            <Reveal key={product.sku} delay={(index % ITEMS_PER_PAGE) * 60}>
              <ProductCard product={product} priority={index === 0} eager={index < 4} />
            </Reveal>
          ))}
        </div>
      )}

      {hasMore ? (
        <div className={styles.loadMoreWrap}>
          <button
            type="button"
            onClick={() => setVisibleCount((count) => count + ITEMS_PER_PAGE)}
            className={styles.loadMoreBtn}
          >
            Load More
          </button>
        </div>
      ) : null}
    </section>
  );
}
