'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDownIcon } from './icons';
import { SORT_OPTIONS } from '@/lib/shop-filters';
import styles from './ProductBrowser.module.css';

/** Desktop sort control on the right of the All products heading. */
export default function SortMenu({ sort, onSort, className = '' }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!wrapRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const current = SORT_OPTIONS.find((option) => option.id === sort) ?? SORT_OPTIONS[0];

  return (
    <div ref={wrapRef} className={`${styles.sortWrap} ${className}`}>
      <button
        type="button"
        className={styles.sortButton}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        Sort: {current.label}
        <ChevronDownIcon />
      </button>
      {open ? (
        <div className={styles.sortMenu} role="menu" aria-label="Sort pieces">
          {SORT_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="menuitemradio"
              aria-checked={sort === option.id}
              className={`${styles.sortItem} ${sort === option.id ? styles.sortItemOn : ''}`}
              onClick={() => {
                onSort(option.id);
                setOpen(false);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
