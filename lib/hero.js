import { collectionPhonePhoto, collectionWidePhoto, SALE_TAG_TEXT } from './collections.js';
import { formatPkr } from './money.js';

/**
 * The three home hero slides in their fixed order. The words are code; the
 * photos come from collection metadata with the shipped crops as fallback, and
 * the sale slide's lowest price is read from the sale collection's products.
 */
const HERO_SLIDE_SPECS = [
  {
    id: 'WC26',
    heading: 'Winter Collection 2026',
    line: 'Every piece is hand embroidered.',
    cta: 'Shop the collection',
  },
  {
    id: 'SC26',
    heading: 'Season End Sale',
    tag: SALE_TAG_TEXT,
    cta: 'Shop the sale',
    salePriceLine: true,
  },
  {
    id: 'AC26',
    heading: 'Autumn Collection 2026',
    line: 'Hand-embroidered 3-piece suits.',
    cta: 'Shop the collection',
  },
];

function lowestEffectivePrice(products, collectionId) {
  const prices = (Array.isArray(products) ? products : [])
    .filter((product) => String(product?.collectionId ?? '').toUpperCase() === collectionId)
    .map((product) => Number(product?.salePrice ?? product?.price))
    .filter((price) => Number.isFinite(price));
  return prices.length ? Math.min(...prices) : null;
}

/** Server-built slide data for the client hero carousel. */
export function buildHeroSlides(collections = [], products = []) {
  const byId = new Map(
    (Array.isArray(collections) ? collections : []).map((collection) => [
      String(collection?.id ?? '').toUpperCase(),
      collection,
    ]),
  );

  return HERO_SLIDE_SPECS.map((spec) => {
    const collection = byId.get(spec.id) ?? null;
    const wideSrc = collectionWidePhoto(collection, spec.id);
    const phoneSrc = collectionPhonePhoto(collection, spec.id);

    let line = spec.line;
    if (spec.salePriceLine) {
      const lowest = lowestEffectivePrice(products, spec.id);
      line =
        lowest === null
          ? 'Hand-embroidered 2-piece suits.'
          : `Hand-embroidered 2-piece suits from ${formatPkr(lowest)}.`;
    }

    return {
      id: spec.id,
      href: `/${spec.id}`,
      heading: spec.heading,
      tag: spec.tag ?? null,
      line,
      cta: spec.cta,
      wideSrc,
      phoneSrc,
    };
  });
}
