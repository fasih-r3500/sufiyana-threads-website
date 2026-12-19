'use client';

import { useMemo, useState } from 'react';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import Link from 'next/link';
import ProductCard from '@/components/ProductCard/ProductCard';
import {
  SALE_BANNER_TEXT,
  collectionBannerArt,
  collectionBannerSizes,
} from '@/lib/collections';
import styles from './CollectionDetail.module.css';

const CATEGORIES = ['All', '3-PIECE-SUIT', '2-PIECE-SUIT'];
const ITEMS_PER_PAGE = 8;

/**
 * Collection listing: the live page's category filter, sort select and
 * "Load More" pagination over one collection's products.
 */
export default function CollectionBrowser({ collection }) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [sortOption, setSortOption] = useState('newest');
  const [visibleCount, setVisibleCount] = useState(ITEMS_PER_PAGE);

  const sorted = useMemo(() => {
    const filtered =
      activeCategory === 'All'
        ? collection.products
        : collection.products.filter((product) => product.category === activeCategory);

    return [...filtered].sort((a, b) => {
      if (sortOption === 'price-asc') {
        if (a.price === b.price) return a.title.localeCompare(b.title);
        return a.price - b.price;
      }
      if (sortOption === 'price-desc') {
        if (a.price === b.price) return a.title.localeCompare(b.title);
        return b.price - a.price;
      }
      if (sortOption === 'name-asc') return a.title.localeCompare(b.title);
      if (sortOption === 'name-desc') return b.title.localeCompare(a.title);
      return 0;
    });
  }, [collection.products, activeCategory, sortOption]);

  const visibleProducts = sorted.slice(0, visibleCount);
  const hasMore = visibleCount < sorted.length;
  const banner = collectionBannerArt(collection);

  return (
    <div className={styles.section}>
      {/* The collection's own banner from Medusa metadata, when it has one. The collection
          title stays the page heading below; a collection without a banner renders exactly
          as it did before. The declared size is the banner's own, and the width hint is the
          width it is actually painted at (see lib/collections.js). */}
      {banner ? (
        <div className={styles.banner}>
          <ResponsiveImage
            src={banner.src}
            alt={banner.alt}
            width={banner.width}
            height={banner.height}
            sizes={collectionBannerSizes(banner)}
            className={styles.bannerImage}
            localDerivatives
            loading="eager"
            fetchPriority="auto"
          />
        </div>
      ) : null}

      {collection.onSale ? <div className={styles.saleBanner}>{SALE_BANNER_TEXT}</div> : null}

      <h2 className={styles.heading}>{collection.name}</h2>

      <div className={styles.controlsWrap}>
        <div className={styles.controlsSpacer} />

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

        <div className={styles.sortContainer}>
          <label htmlFor="sort" className={styles.sortLabel}>
            Sort By:
          </label>
          <select
            id="sort"
            value={sortOption}
            onChange={(event) => {
              setSortOption(event.target.value);
              setVisibleCount(ITEMS_PER_PAGE);
            }}
            className={styles.sortSelect}
          >
            <option value="newest">Newest First</option>
            <option value="name-asc">Alphabetical: A-Z</option>
            <option value="name-desc">Alphabetical: Z-A</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {visibleProducts.length === 0 ? (
        <div className={styles.emptyCollection}>
          <div className={styles.emptyContent}>
            <p className={styles.emptyEyebrow}>Coming soon</p>
            <h3 className={styles.emptyHeading}>Pieces for this collection are on their way.</h3>
            <p className={styles.emptyDescription}>
              The collection is live in the shop; its first pieces are still being photographed.
            </p>
            <Link href="/shop" className={styles.emptyLink}>
              Browse all pieces
            </Link>
          </div>
        </div>
      ) : (
        <div className={styles.grid}>
          {visibleProducts.map((product, index) => (
            <ProductCard
              key={product.sku}
              product={product}
              priority={index === 0}
              eager={index < 2}
            />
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
    </div>
  );
}
