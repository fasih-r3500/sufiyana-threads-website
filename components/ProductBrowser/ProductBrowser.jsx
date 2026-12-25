'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import FilterColumn from './FilterColumn';
import FilterSheet from './FilterSheet';
import ProductGrid from './ProductGrid';
import SortMenu from './SortMenu';
import { FilterIcon, CloseIcon } from './icons';
import {
  FILTER_KEYS,
  SHOP_BATCH_SIZE,
  buildFilterOptions,
  buildShopUrl,
  countLabel,
  emptyFilters,
  filterCounts,
  filterProducts,
  hasActiveFilters,
  parseShopSearch,
  selectedChips,
  selectedCount,
  sortProducts,
  toggleFilter,
} from '@/lib/shop-filters';
import { PIECES_ID } from '@/lib/site';
import styles from './ProductBrowser.module.css';

/**
 * Keeps the filters in step with the address for router navigations as well as
 * native history changes. It sits behind Suspense so the static page still
 * prerenders while this tiny child reads the browser search params.
 */
function AddressSync({ onSearch }) {
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    onSearch(search);
  }, [onSearch, search]);

  return null;
}

/**
 * Shop piece browser: All products heading and count, sort menu, sticky filter
 * column on desktop, sticky Filter and sort bar with a sheet on phones, chips,
 * the reusable piece grid and Show more. Filters and sort live in the browser
 * address so the server page keeps its 60 second cache.
 */
export default function ProductBrowser({
  products = [],
  collections = [],
  heading = 'All products',
  basePath = '/shop',
}) {
  const router = useRouter();
  const repairedInitialRoute = useRef(false);
  const options = useMemo(
    () => buildFilterOptions(products, collections),
    [products, collections],
  );

  const [filters, setFilters] = useState(() => emptyFilters());
  const [sort, setSort] = useState('new');
  const [shown, setShown] = useState(SHOP_BATCH_SIZE);
  const [sheetOpen, setSheetOpen] = useState(false);

  // The URL is read after hydration, never during the server render, so the
  // cached page HTML stays the same for every address. useSearchParams also
  // catches same-route link changes that do not remount this component.
  const applySearch = useCallback((search) => {
    const parsed = parseShopSearch(search, options);
    setFilters(parsed.filters);
    setSort(parsed.sort);
    setShown(SHOP_BATCH_SIZE);
  }, [options]);

  // Next 16 learns the initial static page under the bare pathname with
  // the filtered address as its canonical URL. A later push to /shop reuses
  // that entry and leaves the filtered address in place. Replacing the current
  // address once rebuilds the entry without changing the visible URL.
  useEffect(() => {
    if (repairedInitialRoute.current) return;
    repairedInitialRoute.current = true;
    if (window.location.search) {
      router.replace(window.location.href, { scroll: false });
    }
  }, [router]);

  useEffect(() => {
    if (!sheetOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [sheetOpen]);

  const syncAddress = (nextFilters, nextSort) => {
    const url = buildShopUrl({ filters: nextFilters, sort: nextSort }, basePath);
    const queryAt = url.indexOf('?');
    const oldParams = new URLSearchParams(window.location.search);
    for (const key of FILTER_KEYS) oldParams.delete(key);
    oldParams.delete('sort');
    const untouched = oldParams.toString();
    const query = [queryAt === -1 ? '' : url.slice(queryAt + 1), untouched]
      .filter(Boolean)
      .join('&');
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
    // Push through the router so its internal search-param tree stays in step
    // with the address; native pushState left a later header Shop link
    // restoring the address the page first loaded with. No scroll or reload.
    router.push(nextUrl, { scroll: false });
  };

  const applyState = (nextFilters, nextSort) => {
    setFilters(nextFilters);
    setSort(nextSort);
    setShown(SHOP_BATCH_SIZE);
    syncAddress(nextFilters, nextSort);
  };

  const onToggle = (group, value) => {
    applyState(toggleFilter(filters, options, group, value), sort);
  };
  const onClear = () => applyState(emptyFilters(), sort);
  const onSort = (nextSort) => applyState(filters, nextSort);

  const filtered = useMemo(() => filterProducts(products, filters), [products, filters]);
  const sorted = useMemo(() => sortProducts(filtered, sort), [filtered, sort]);
  const counts = useMemo(
    () => filterCounts(products, filters, options),
    [products, filters, options],
  );
  const chips = selectedChips(options, filters);
  const active = hasActiveFilters(filters);
  const activeTicks = selectedCount(filters);

  const visible = sorted.slice(0, shown);
  const hasMore = visible.length < sorted.length;
  const nextBatch = Math.min(SHOP_BATCH_SIZE, sorted.length - visible.length);
  const progress = sorted.length ? Math.round((visible.length / sorted.length) * 100) : 0;

  return (
    <section id={PIECES_ID} className={styles.browser} aria-labelledby="all-products-heading">
      <Suspense fallback={null}>
        <AddressSync onSearch={applySearch} />
      </Suspense>
      <div className={styles.head}>
        <div className={styles.headLeft}>
          <h2 id="all-products-heading" className={styles.heading}>
            {heading}
          </h2>
          <span className={styles.count} aria-live="polite">
            {countLabel(sorted.length, products.length, active)}
          </span>
        </div>
        <SortMenu sort={sort} onSort={onSort} className={styles.desktopSort} />
      </div>

      <div className={styles.phoneBar}>
        <button
          type="button"
          className={styles.filterButton}
          aria-haspopup="dialog"
          aria-expanded={sheetOpen}
          onClick={() => setSheetOpen(true)}
        >
          <FilterIcon />
          Filter and sort{activeTicks ? ` (${activeTicks})` : ''}
        </button>
      </div>

      <div className={styles.layout}>
        <FilterColumn
          groups={options}
          filters={filters}
          counts={counts}
          onToggle={onToggle}
        />

        <div className={styles.results}>
          {chips.length > 0 ? (
            <div className={styles.chips}>
              {chips.map((chip) => (
                <button
                  key={`${chip.group}:${chip.id}`}
                  type="button"
                  className={styles.chip}
                  onClick={() => onToggle(chip.group, chip.id)}
                  aria-label={`Remove ${chip.label} filter`}
                >
                  {chip.label}
                  <CloseIcon />
                </button>
              ))}
              <button type="button" className={styles.clear} onClick={onClear}>
                Clear all
              </button>
            </div>
          ) : null}

          {sorted.length === 0 ? (
            <div className={styles.empty}>
              <p className={styles.emptyText}>No pieces match these filters.</p>
              <button type="button" className={styles.linkButton} onClick={onClear}>
                Clear all filters
              </button>
            </div>
          ) : (
            <>
              <ProductGrid products={visible} />
              <div className={styles.moreBox}>
                {hasMore ? (
                  <>
                    <p className={styles.moreText}>
                      Showing {visible.length} of {sorted.length}
                    </p>
                    <div
                      className={styles.progress}
                      role="progressbar"
                      aria-label={`${visible.length} of ${sorted.length} pieces shown`}
                      aria-valuemin={0}
                      aria-valuemax={sorted.length}
                      aria-valuenow={visible.length}
                    >
                      <span className={styles.progressBar} style={{ width: `${progress}%` }} />
                    </div>
                    <button
                      type="button"
                      className={styles.moreButton}
                      onClick={() => setShown((count) => count + SHOP_BATCH_SIZE)}
                    >
                      Show {nextBatch} more
                    </button>
                  </>
                ) : (
                  <p className={styles.moreText}>
                    All {sorted.length} {sorted.length === 1 ? 'piece' : 'pieces'} shown
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {sheetOpen ? (
        <FilterSheet
          groups={options}
          filters={filters}
          counts={counts}
          sort={sort}
          resultCount={sorted.length}
          onToggle={onToggle}
          onSort={onSort}
          onClear={onClear}
          onClose={() => setSheetOpen(false)}
        />
      ) : null}
    </section>
  );
}
