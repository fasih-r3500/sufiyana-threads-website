'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import Link from 'next/link';
import ProductCard from '@/components/ProductCard/ProductCard';
import { SALE_BANNER_TEXT, collectionBannerArt } from '@/lib/collections';
import { collectionBannerCopy, productKindKey } from '@/lib/collection-banner';
import {
  COLLECTION_SORTS,
  collectionKindGroups,
  collectionPricesDiffer,
  sortCollectionProducts,
} from '@/lib/collection-page';
import styles from './CollectionDetail.module.css';

const CARD_SIZES =
  '(max-width: 767px) calc(50vw - 22px), (min-width: 1280px) 286px, calc((100vw - 136px) / 4)';
const EMPTY_PRODUCTS = [];

/**
 * Collection page below the banner (Quiet index): the home cards in a four-across
 * desktop and two-across phone grid with every piece on one page, a top bar with
 * the count, kind tabs only where kinds mix and sort only where prices differ,
 * then More collections, Customer reviews and How each piece is made.
 */
export default function CollectionBrowser({ collection }) {
  const products = collection.products ?? EMPTY_PRODUCTS;
  const kindGroups = useMemo(() => collectionKindGroups(products), [products]);
  const showKinds = kindGroups.length > 1;
  const showSort = useMemo(() => collectionPricesDiffer(products), [products]);
  const [activeKind, setActiveKind] = useState('all');
  const [sort, setSort] = useState('newest');
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef(null);
  const sortButtonRef = useRef(null);

  useEffect(() => {
    if (!sortOpen) return undefined;
    const closeOnPointer = (event) => {
      if (!sortRef.current?.contains(event.target)) setSortOpen(false);
    };
    const closeOnKey = (event) => {
      if (event.key === 'Escape') {
        setSortOpen(false);
        sortButtonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOnPointer);
    document.addEventListener('keydown', closeOnKey);
    return () => {
      document.removeEventListener('pointerdown', closeOnPointer);
      document.removeEventListener('keydown', closeOnKey);
    };
  }, [sortOpen]);

  const activeKindValue = showKinds ? activeKind : 'all';
  const visible = useMemo(() => {
    const filtered =
      activeKindValue === 'all'
        ? products
        : products.filter((product) => productKindKey(product) === activeKindValue);
    return sortCollectionProducts(filtered, showSort ? sort : 'newest');
  }, [products, activeKindValue, showSort, sort]);

  const banner = collectionBannerArt(collection);
  const bannerCopy = collectionBannerCopy(collection);
  const currentSortLabel =
    COLLECTION_SORTS.find((option) => option.value === sort)?.label ?? 'Newest';
  const countLabel = `${visible.length} ${visible.length === 1 ? 'piece' : 'pieces'}`;

  return (
    <>
      {/* One full-width photo with the collection name, breadcrumb and facts over it.
          Collections without a photo keep the plain heading fallback. */}
      {banner ? (
        <div className={styles.banner}>
          <ResponsiveImage
            src={banner.src}
            alt={banner.alt}
            fill
            sizes="(max-width: 1280px) 100vw, 1280px"
            className={styles.bannerImage}
            localDerivatives
            loading="eager"
            fetchPriority="auto"
          />
          <div className={styles.bannerShade} aria-hidden="true" />
          <div className={styles.bannerText}>
            <p className={styles.breadcrumb}>{bannerCopy.breadcrumb}</p>
            <h1 className={styles.bannerName}>{collection.name}</h1>
            {bannerCopy.tag ? (
              <p className={styles.tagRow}>
                <span className={styles.tag}>{bannerCopy.tag}</span>
              </p>
            ) : null}
            {bannerCopy.line ? <p className={styles.bannerLine}>{bannerCopy.line}</p> : null}
          </div>
        </div>
      ) : null}

      <div className={styles.body}>
        {!banner && collection.onSale ? (
          <div className={styles.saleBanner}>{SALE_BANNER_TEXT}</div>
        ) : null}

        {!banner ? <h2 className={styles.heading}>{collection.name}</h2> : null}

        {products.length === 0 ? (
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
          <>
            <div className={styles.toolbar}>
              <span className={styles.count}>{countLabel}</span>

              {showKinds ? (
                <div className={styles.kinds} role="group" aria-label="Filter by kind">
                  <button
                    type="button"
                    className={`${styles.kindButton} ${activeKindValue === 'all' ? styles.kindActive : ''}`}
                    aria-pressed={activeKindValue === 'all'}
                    onClick={() => setActiveKind('all')}
                  >
                    All
                    <i className={styles.kindCount}>{products.length}</i>
                  </button>
                  {kindGroups.map((group) => (
                    <button
                      key={group.key}
                      type="button"
                      className={`${styles.kindButton} ${activeKindValue === group.key ? styles.kindActive : ''}`}
                      aria-pressed={activeKindValue === group.key}
                      onClick={() => setActiveKind(group.key)}
                    >
                      {group.label}
                      <i className={styles.kindCount}>{group.count}</i>
                    </button>
                  ))}
                </div>
              ) : (
                <div className={styles.kindsSpacer} aria-hidden="true" />
              )}

              {showSort ? (
                <div className={styles.sortWrap} ref={sortRef}>
                  <button
                    ref={sortButtonRef}
                    type="button"
                    className={styles.sortButton}
                    aria-haspopup="menu"
                    aria-expanded={sortOpen}
                    onClick={() => setSortOpen((open) => !open)}
                  >
                    Sort: {currentSortLabel}
                    <svg
                      className={styles.sortChevron}
                      viewBox="0 0 24 24"
                      width="14"
                      height="14"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </button>
                  {sortOpen ? (
                    <div className={styles.sortMenu} role="menu" aria-label="Sort pieces">
                      {COLLECTION_SORTS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          role="menuitemradio"
                          aria-checked={sort === option.value}
                          className={`${styles.sortOption} ${sort === option.value ? styles.sortOptionActive : ''}`}
                          onClick={() => {
                            setSort(option.value);
                            setSortOpen(false);
                            sortButtonRef.current?.focus();
                          }}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className={styles.sortWrap} aria-hidden="true" />
              )}
            </div>

            <div className={styles.grid}>
              {visible.map((product, index) => (
                <ProductCard
                  key={product.sku}
                  product={product}
                  priority={index === 0}
                  eager={index < 2}
                  variant="home"
                  serifName
                  sizes={CARD_SIZES}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
