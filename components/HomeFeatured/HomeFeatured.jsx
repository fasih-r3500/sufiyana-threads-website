'use client';

import { useState } from 'react';
import Link from 'next/link';
import ProductCard from '@/components/ProductCard/ProductCard';
import styles from './HomeFeatured.module.css';

const CARD_SIZES =
  '(max-width: 767px) 44vw, (min-width: 1280px) 292px, calc((100vw - 112px) / 4)';

/**
 * Home Featured row: four cards under the hero. New arrivals show first; the
 * Best sellers tab appears only when the store backend's ranking returned a
 * full four catalog pieces, and switches the same row to that ranked set.
 */
export default function HomeFeatured({ newArrivals = [], bestSellers = [] }) {
  const [tab, setTab] = useState('new');
  const showTabs = newArrivals.length > 0 && bestSellers.length >= 4;
  const activeTab = showTabs ? tab : 'new';
  const products = activeTab === 'best' ? bestSellers : newArrivals;

  if (newArrivals.length === 0) return null;

  return (
    <section className={styles.section} aria-labelledby="featured-heading">
      <div className={styles.inner}>
        <div className={styles.header}>
          <div className={styles.titleTabs}>
            <h2 id="featured-heading" className={styles.heading}>
              Featured
            </h2>
            {showTabs ? (
              <div className={styles.tabs} role="group" aria-label="Choose featured products">
                <button
                  type="button"
                  className={`${styles.tab} ${activeTab === 'new' ? styles.tabActive : ''}`}
                  aria-pressed={activeTab === 'new'}
                  onClick={() => setTab('new')}
                >
                  New arrivals
                </button>
                <button
                  type="button"
                  className={`${styles.tab} ${activeTab === 'best' ? styles.tabActive : ''}`}
                  aria-pressed={activeTab === 'best'}
                  onClick={() => setTab('best')}
                >
                  Best sellers
                </button>
              </div>
            ) : null}
          </div>
          <Link href="/shop" className={styles.viewAll} prefetch={false}>
            View all
          </Link>
        </div>

        <div
          className={styles.rail}
          role="region"
          aria-label={activeTab === 'best' ? 'Best sellers' : 'New arrivals'}
        >
          {products.map((product) => (
            <div key={product.sku} className={styles.slide}>
              <ProductCard product={product} variant="home" sizes={CARD_SIZES} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
