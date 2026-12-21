'use client';

import { useState } from 'react';
import Link from 'next/link';
import FeaturedRail from './FeaturedRail';
import { FEATURED_SIZE } from '@/lib/home-constants';
import styles from './HomeFeatured.module.css';

/**
 * Home Featured row: New arrivals first, then the second tab. The second tab
 * is Best sellers when the store ranking resolved at least four pieces, and
 * Trending (catalog fallback) otherwise, so the row never shows a missing tab.
 * Each tab carries a pool of pieces; its rail adds a batch as the reader
 * scrolls toward the end.
 */
export default function HomeFeatured({
  newArrivals = [],
  bestSellers = [],
  trending = [],
}) {
  const [tab, setTab] = useState('new');
  const hasBestSellers = bestSellers.length >= FEATURED_SIZE;
  const secondary = hasBestSellers ? bestSellers : trending;
  const secondaryLabel = hasBestSellers ? 'Best sellers' : 'Trending';
  const showTabs = newArrivals.length > 0 && secondary.length >= FEATURED_SIZE;
  const activeTab = showTabs ? tab : 'new';
  const products = activeTab === 'best' ? secondary : newArrivals;

  if (newArrivals.length === 0) return null;

  const chooseTab = (next) => {
    if (next === activeTab) return;
    setTab(next);
  };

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
                  onClick={() => chooseTab('new')}
                >
                  New arrivals
                </button>
                <button
                  type="button"
                  className={`${styles.tab} ${activeTab === 'best' ? styles.tabActive : ''}`}
                  aria-pressed={activeTab === 'best'}
                  onClick={() => chooseTab('best')}
                >
                  {secondaryLabel}
                </button>
              </div>
            ) : null}
          </div>
          <Link href="/shop" className={styles.viewAll} prefetch={false}>
            View all
          </Link>
        </div>

        <FeaturedRail
          key={activeTab}
          products={products}
          ariaLabel={activeTab === 'best' ? secondaryLabel : 'New arrivals'}
        />
      </div>
    </section>
  );
}
