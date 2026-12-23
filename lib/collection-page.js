import { kindDisplayName, productKindKey } from './collection-banner.js';

/**
 * Client-safe collection page grid rules below the banner (Quiet index):
 *   - kind tabs only where a collection mixes kinds, with per-kind counts;
 *   - a kind selection that is no longer present falls back to All;
 *   - sort (Newest, Price low to high, Price high to low) only where prices differ;
 *   - every piece on one page, no paging.
 *
 * Data loading and review/collection joins live in collection-page-data.js so this
 * module stays safe to import from client components.
 */

export const COLLECTION_SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'low', label: 'Price, low to high' },
  { value: 'high', label: 'Price, high to low' },
];

function effectivePrice(product) {
  const raw = product?.salePrice != null ? product.salePrice : product?.price;
  const number = Number(raw);
  return Number.isFinite(number) ? number : null;
}

function capitalise(label) {
  return label ? `${label.charAt(0).toUpperCase()}${label.slice(1)}` : label;
}

/** Kinds in first-seen product order, each with its count and its singular or plural label. */
export function collectionKindGroups(products = []) {
  const groups = [];
  const byKey = new Map();

  for (const product of Array.isArray(products) ? products : []) {
    const key = productKindKey(product);
    if (!key) continue;
    let group = byKey.get(key);
    if (!group) {
      group = { key, count: 0 };
      byKey.set(key, group);
      groups.push(group);
    }
    group.count += 1;
  }

  return groups.map((group) => ({
    key: group.key,
    count: group.count,
    label: capitalise(kindDisplayName(group.key, group.count)),
  }));
}

/**
 * The kind filter a collection page renders. Groups come only from pieces present,
 * so every visible tab has at least one piece. A selected kind that disappeared
 * (for example after a catalog refresh or a collection change) resolves to All,
 * which keeps a non-empty collection from rendering an empty filtered grid or the
 * Coming soon empty state meant for a collection without any pieces.
 */
export function collectionFilterState(products = [], activeKind = 'all') {
  const list = Array.isArray(products) ? products : [];
  const groups = collectionKindGroups(list);
  const showKinds = groups.length > 1;
  const selected =
    showKinds && groups.some((group) => group.key === activeKind) ? activeKind : 'all';
  const visible =
    selected === 'all'
      ? list
      : list.filter((product) => productKindKey(product) === selected);

  return {
    groups,
    showKinds,
    activeKind: selected,
    products: visible,
    emptyCollection: list.length === 0,
  };
}

/** True when the collection's pieces do not all share one effective price. */
export function collectionPricesDiffer(products = []) {
  const prices = (Array.isArray(products) ? products : [])
    .map(effectivePrice)
    .filter((price) => price !== null);
  return new Set(prices).size > 1;
}

/**
 * Order pieces for the picked sort. "newest" keeps catalog order (newest arrival first);
 * price sorts use the effective price and keep catalog order for ties.
 */
export function sortCollectionProducts(products = [], sort = 'newest') {
  const list = Array.isArray(products) ? products : [];
  if (sort !== 'low' && sort !== 'high') return list;

  const direction = sort === 'low' ? 1 : -1;
  return list
    .map((product, index) => ({ product, index }))
    .sort((a, b) => {
      const pa = effectivePrice(a.product);
      const pb = effectivePrice(b.product);
      if (pa === null && pb === null) return a.index - b.index;
      if (pa === null) return 1;
      if (pb === null) return -1;
      return (pa - pb) * direction || a.index - b.index;
    })
    .map(({ product }) => product);
}

/** The subline shown under Customer reviews. */
export function collectionReviewSubheading({ ownCount = 0, total = 0 } = {}) {
  if (!total) return '';
  if (!ownCount) return 'Newest from across the shop';
  if (total > ownCount) return 'This collection first, then the newest from across the shop';
  return '';
}
