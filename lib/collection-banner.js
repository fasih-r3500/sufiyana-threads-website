import { SALE_TAG_TEXT } from './collections.js';
import { formatPkr } from './money.js';

/**
 * Collection banner copy built from the products Medusa returns for the collection.
 * Kinds come from each product's category, and counts and prices from the products,
 * so the banner never carries a second copy of product data in code.
 *
 * A product's confirmed description line (Medusa subtitle) names its garment; when
 * that line calls the piece a hijab it sets the kind to HIJAB, because the Modest
 * pieces are still filed as DUPATTA or KURTI in the source category. The banner,
 * kind tabs, Shop Type filter and structured category therefore all say Hijab.
 */

const KIND_FORMS = {
  '2-PIECE-SUIT': ['2-piece suit', '2-piece suits'],
  '3-PIECE-SUIT': ['3-piece suit', '3-piece suits'],
  HIJAB: ['hijab', 'hijabs'],
  KURTI: ['kurti', 'kurtis'],
  DUPATTA: ['dupatta', 'dupattas'],
};

const CATEGORY_ALIASES = {
  '2-PIECE-SUITS': '2-PIECE-SUIT',
  '3-PIECE-SUITS': '3-PIECE-SUIT',
  HIJABS: 'HIJAB',
  KURTIS: 'KURTI',
  DUPATTAS: 'DUPATTA',
};

// The established order: suits first, then hijabs and dupattas before kurtis, then any other kind.
const OTHER_KIND_ORDER = ['HIJAB', 'DUPATTA', 'KURTI'];

// The confirmed description line's garment word is last (for example
// "Beige paisley cotton silk hijab"), so only a line ending in hijab counts.
const HIJAB_LINE_END = /\bhijabs?\.?$/i;

/** True when a product's confirmed description line names a hijab. */
export function namesHijab(subtitle) {
  return typeof subtitle === 'string' && HIJAB_LINE_END.test(subtitle.trim());
}

export function categoryKey(product) {
  if (namesHijab(product?.subtitle)) return 'HIJAB';
  const raw = product?.category;
  if (typeof raw !== 'string') return '';
  const key = raw.trim().toUpperCase();
  return CATEGORY_ALIASES[key] ?? key;
}

/** The normalized KIND key for a product, used by banner copy and kind filters. */
export function productKindKey(product) {
  return categoryKey(product);
}

/** Singular or plural display label for a kind key, e.g. "kurti" or "3-piece suits". */
export function kindDisplayName(key, count = 2) {
  const forms = KIND_FORMS[key] ?? unknownKindForms(key);
  if (!forms) return key;
  return count === 1 ? forms[0] : forms[1];
}

function unknownKindForms(raw) {
  const human = raw.toLowerCase().replace(/[-_]+/g, ' ').trim();
  if (!human) return null;
  return [human, human.endsWith('s') ? human : `${human}s`];
}

function joinWithAnd(parts) {
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/**
 * Human list of the kinds in a collection, e.g. "3-piece suits" or
 * "dupattas and a kurti". Suit counts share one phrase when both 2-piece and
 * 3-piece pieces are present, and a single non-suit piece takes "a".
 */
export function collectionKinds(products = []) {
  const counts = new Map();
  for (const product of Array.isArray(products) ? products : []) {
    const key = categoryKey(product);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  if (counts.size === 0) return '';

  const twoPiece = counts.get('2-PIECE-SUIT') ?? 0;
  const threePiece = counts.get('3-PIECE-SUIT') ?? 0;
  const otherParts = [];
  const otherKeys = [...counts.keys()]
    .filter((key) => key !== '2-PIECE-SUIT' && key !== '3-PIECE-SUIT')
    .sort((a, b) => {
      const ra = OTHER_KIND_ORDER.indexOf(a);
      const rb = OTHER_KIND_ORDER.indexOf(b);
      if (ra !== -1 || rb !== -1) return (ra === -1 ? 99 : ra) - (rb === -1 ? 99 : rb);
      return a.localeCompare(b);
    });

  for (const key of otherKeys) {
    const count = counts.get(key);
    const forms = KIND_FORMS[key] ?? unknownKindForms(key);
    if (!forms) continue;
    otherParts.push(count === 1 ? `a ${forms[0]}` : forms[1]);
  }

  const parts = [];
  const suitCount = twoPiece + threePiece;
  if (suitCount > 0) {
    const pieces = [];
    if (twoPiece > 0) pieces.push('2-piece');
    if (threePiece > 0) pieces.push('3-piece');
    parts.push(`${pieces.join(' and ')} ${suitCount === 1 ? 'suit' : 'suits'}`);
  }
  parts.push(...otherParts);

  return joinWithAnd(parts);
}

function numberOrNull(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * Everything the single-photo collection banner writes over the photo:
 * breadcrumb, name, the sale tag only when the collection has a sale, and one
 * sentence of kinds, piece count and prices.
 */
export function collectionBannerCopy(collection) {
  const name = collection?.name ?? '';
  const products = Array.isArray(collection?.products) ? collection.products : [];
  const onSale = Boolean(collection?.onSale);
  const count = products.length;

  const effectivePrices = products
    .map((product) => numberOrNull(product?.salePrice ?? product?.price))
    .filter((price) => price !== null);
  const originalPrices = products
    .map((product) => numberOrNull(product?.price))
    .filter((price) => price !== null);

  const from = effectivePrices.length ? Math.min(...effectivePrices) : null;
  const was = originalPrices.length ? Math.min(...originalPrices) : null;
  const kinds = collectionKinds(products);

  let line = '';
  if (count > 0 && from !== null) {
    const kindsSentence = kinds
      ? `${kinds.charAt(0).toUpperCase()}${kinds.slice(1)}, hand embroidered. `
      : '';
    const pieceWord = count === 1 ? 'piece' : 'pieces';
    if (onSale) {
      let facts = `${count} ${pieceWord} at ${formatPkr(from)}`;
      if (was !== null && was > from) facts += `, down from ${formatPkr(was)}`;
      line = `${kindsSentence}${facts}.`;
    } else {
      line = `${kindsSentence}${count} ${pieceWord} from ${formatPkr(from)}.`;
    }
  }

  return {
    breadcrumb: `Home / Collections / ${name}`,
    name,
    tag: onSale ? SALE_TAG_TEXT : null,
    line,
  };
}
