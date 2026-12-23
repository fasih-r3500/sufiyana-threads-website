import { effectiveUnitPrice } from './meta/core.js';
import { categoryKey } from './collection-banner.js';
import { orderedCollections } from './collections.js';
import { collectionDisplayName } from './display.js';

/**
 * Shop filter, sort and pagination rules.
 *
 * The filter state lives in the browser address so the Shop page stays cached
 * (see app/shop/page.js). This module is pure so the sidebar, phone sheet and
 * tests share one rule for counts, availability and price bands.
 */

/** Pieces added by one Show more press, and the first batch a filter change returns to. */
export const SHOP_BATCH_SIZE = 24;

export const SORT_OPTIONS = [
  { id: 'new', label: 'Newest' },
  { id: 'price-low', label: 'Price: low to high' },
  { id: 'price-high', label: 'Price: high to low' },
];

export const FILTER_KEYS = ['collection', 'type', 'availability', 'price'];

const TYPE_OPTIONS = [
  { id: '3-piece-suit', label: '3-piece suits', category: '3-PIECE-SUIT' },
  { id: '2-piece-suit', label: '2-piece suits', category: '2-PIECE-SUIT' },
  { id: 'hijab', label: 'Hijabs', category: 'HIJAB' },
  { id: 'dupatta', label: 'Dupattas', category: 'DUPATTA' },
  { id: 'kurti', label: 'Kurtis', category: 'KURTI' },
];

const TYPE_BY_CATEGORY = new Map(
  TYPE_OPTIONS.map((option) => [option.category, option.id]),
);

const AVAILABILITY_OPTIONS = [
  { id: 'ready', label: 'Ready to ship', chipLabel: 'Ready to ship' },
  { id: 'made-to-order', label: 'Made to order, 2–3 weeks', chipLabel: 'Made to order' },
];

export const PRICE_OPTIONS = [
  { id: 'under-10000', label: 'Under PKR 10,000' },
  { id: '10000-20000', label: 'PKR 10,000 to 20,000' },
  { id: 'over-20000', label: 'Over PKR 20,000' },
];

export function emptyFilters() {
  return { collection: [], type: [], availability: [], price: [] };
}

/** Sale price when there is one, otherwise the regular price. */
export function effectivePrice(product) {
  return effectiveUnitPrice(product?.price, product?.salePrice);
}

/** Price band on the effective price: 10,000 starts the middle band, 20,000 the top band. */
export function priceBand(product) {
  const price = effectivePrice(product);
  if (price < 10000) return 'under-10000';
  if (price < 20000) return '10000-20000';
  return 'over-20000';
}

/** The same rule ProductCard uses: a backorderable piece with no stock is made to order. */
export function productAvailability(product) {
  const noStock = Number(product?.stock ?? 0) <= 0;
  return product?.madeToOrder && noStock ? 'made-to-order' : 'ready';
}

export function productType(product) {
  return TYPE_BY_CATEGORY.get(categoryKey(product)) ?? '';
}

export function optionValue(product, group) {
  if (group === 'collection') return String(product?.collectionId ?? '').toUpperCase();
  if (group === 'type') return productType(product);
  if (group === 'availability') return productAvailability(product);
  if (group === 'price') return priceBand(product);
  return '';
}

/**
 * The four groups and their options, in display order. Collections follow
 * COLLECTION_ORDER; a type with no pieces in the shop is left out so its option
 * never appears greyed forever.
 */
export function buildFilterOptions(products = [], collections = []) {
  const list = Array.isArray(products) ? products : [];
  const presentTypes = new Set(list.map(productType).filter(Boolean));

  return [
    {
      id: 'collection',
      label: 'Collection',
      options: orderedCollections(Array.isArray(collections) ? collections : [])
        .filter((collection) => collection?.id)
        .map((collection) => {
          const id = String(collection.id).toUpperCase();
          return {
            id,
            label: collectionDisplayName(id, collection.name ?? collection.id),
          };
        }),
    },
    {
      id: 'type',
      label: 'Type',
      options: TYPE_OPTIONS.filter((option) => presentTypes.has(option.id)).map(
        ({ id, label }) => ({ id, label }),
      ),
    },
    {
      id: 'availability',
      label: 'Availability',
      options: AVAILABILITY_OPTIONS.map((option) => ({ ...option })),
    },
    {
      id: 'price',
      label: 'Price',
      options: PRICE_OPTIONS.map((option) => ({ ...option })),
    },
  ];
}

export function matchesFilters(product, filters, skipGroup = null) {
  for (const group of FILTER_KEYS) {
    if (group === skipGroup) continue;
    const selected = filters?.[group] ?? [];
    if (selected.length === 0) continue;
    if (!selected.includes(optionValue(product, group))) return false;
  }
  return true;
}

export function filterProducts(products = [], filters) {
  return (Array.isArray(products) ? products : []).filter((product) =>
    matchesFilters(product, filters),
  );
}

export function sortProducts(products = [], sort = 'new') {
  const list = Array.isArray(products) ? products.slice() : [];
  if (sort !== 'price-low' && sort !== 'price-high') return list;

  return list.sort((a, b) => {
    const priceOrder = effectivePrice(a) - effectivePrice(b);
    const order =
      priceOrder ||
      String(a?.name ?? a?.title ?? '').localeCompare(String(b?.name ?? b?.title ?? ''));
    return sort === 'price-low' ? order : -order;
  });
}

/** Count beside each option, applying every other group's ticks but not its own. */
export function filterCounts(products = [], filters, filterOptions = null) {
  const counts = { collection: {}, type: {}, availability: {}, price: {} };
  for (const group of Array.isArray(filterOptions) ? filterOptions : []) {
    for (const option of group.options) counts[group.id][option.id] = 0;
  }

  for (const product of Array.isArray(products) ? products : []) {
    for (const group of FILTER_KEYS) {
      if (!matchesFilters(product, filters, group)) continue;
      const value = optionValue(product, group);
      if (!value) continue;
      counts[group][value] = (counts[group][value] ?? 0) + 1;
    }
  }

  return counts;
}

export function selectedCount(filters) {
  return FILTER_KEYS.reduce((total, group) => total + (filters?.[group]?.length ?? 0), 0);
}

export function hasActiveFilters(filters) {
  return selectedCount(filters) > 0;
}

/** Ticked options as chips, in group and option order. */
export function selectedChips(filterOptions, filters) {
  const chips = [];
  for (const group of filterOptions) {
    const selected = filters?.[group.id] ?? [];
    for (const option of group.options) {
      if (!selected.includes(option.id)) continue;
      chips.push({
        group: group.id,
        id: option.id,
        label: option.chipLabel ?? option.label,
      });
    }
  }
  return chips;
}

export function toggleFilter(filters, filterOptions, groupId, optionId) {
  const group = filterOptions.find((entry) => entry.id === groupId);
  if (!group) return filters;
  const selected = new Set(filters?.[groupId] ?? []);
  if (selected.has(optionId)) selected.delete(optionId);
  else selected.add(optionId);

  return {
    ...filters,
    [groupId]: group.options.map((option) => option.id).filter((id) => selected.has(id)),
  };
}

export function parseShopSearch(search, filterOptions) {
  const params = new URLSearchParams(search ?? '');
  const filters = emptyFilters();

  for (const group of filterOptions) {
    const requested = (params.get(group.id) ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
      .map((value) => (group.id === 'collection' ? value.toUpperCase() : value));
    const wanted = new Set(requested);
    filters[group.id] = group.options
      .map((option) => option.id)
      .filter((id) => wanted.has(id));
  }

  const requestedSort = params.get('sort');
  const sort = SORT_OPTIONS.some((option) => option.id === requestedSort)
    ? requestedSort
    : 'new';

  return { filters, sort };
}

export function buildShopUrl({ filters, sort }, basePath = '/shop') {
  const parts = [];
  for (const group of FILTER_KEYS) {
    const selected = filters?.[group] ?? [];
    if (selected.length) parts.push(`${group}=${selected.map(encodeURIComponent).join(',')}`);
  }
  if (sort && sort !== 'new') parts.push(`sort=${encodeURIComponent(sort)}`);
  return `${basePath}${parts.length ? `?${parts.join('&')}` : ''}`;
}

export function countLabel(filteredCount, totalCount, active) {
  return active ? `${filteredCount} of ${totalCount} pieces` : `${totalCount} pieces`;
}
