'use client';

import { useEffect, useRef } from 'react';
import FilterGroups from './FilterGroups';
import { CloseIcon } from './icons';
import { SORT_OPTIONS } from '@/lib/shop-filters';
import styles from './ProductBrowser.module.css';

/** Phone sheet: Sort, the four groups, Clear all and Show N pieces. */
export default function FilterSheet({
  groups,
  filters,
  counts,
  sort,
  resultCount,
  onToggle,
  onSort,
  onClear,
  onClose,
}) {
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  return (
    <>
      <div className={styles.scrim} onClick={onClose} aria-hidden="true" />
      <div className={styles.sheet} role="dialog" aria-label="Filter and sort">
        <div className={styles.sheetHead}>
          <h2 className={styles.sheetTitle}>Filter and sort</h2>
          <button
            ref={closeRef}
            type="button"
            className={styles.sheetClose}
            onClick={onClose}
            aria-label="Close filter and sort"
          >
            <CloseIcon />
          </button>
        </div>

        <div className={styles.sheetBody}>
          <div className={styles.group}>
            <h3 className={styles.groupTitle}>Sort</h3>
            {SORT_OPTIONS.map((option) => {
              const selected = sort === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  className={`${styles.option} ${styles.radio} ${selected ? styles.optionOn : ''}`}
                  aria-pressed={selected}
                  onClick={() => onSort(option.id)}
                >
                  <span className={styles.box} aria-hidden="true" />
                  <span className={styles.optionLabel}>{option.label}</span>
                </button>
              );
            })}
          </div>

          <FilterGroups
            groups={groups}
            filters={filters}
            counts={counts}
            onToggle={onToggle}
          />
        </div>

        <div className={styles.sheetFoot}>
          <button type="button" className={styles.linkButton} onClick={onClear}>
            Clear all
          </button>
          <button type="button" className={styles.showButton} onClick={onClose}>
            Show {resultCount} {resultCount === 1 ? 'piece' : 'pieces'}
          </button>
        </div>
      </div>
    </>
  );
}
