import { collectionPhonePhoto, collectionWidePhoto } from './collections.js';
import { SALE_TAG_TEXT } from './site.js';
import { SHOP_SEGMENT } from './display.js';
import { formatPkr } from './money.js';
import { belongsToCollection, findProduct } from './store.js';

/**
 * The home hero's three slides: the shop admin's places hero-1 to hero-3, in this order.
 *
 * These are the words and order the website ships with. Staff can replace a slide's photos,
 * words, link and place in the order on the Site images page (lib/site-images.js); a slide
 * they left alone keeps what is here, and its photo from collection metadata or the shipped
 * crop. The names of the word fields are the ones the shop answers with.
 */
const HERO_SLIDES = [
  {
    id: 'WC26',
    words: {
      heading: 'Winter Collection 2026',
      line: 'Every piece is hand embroidered.',
      button_words: 'Shop the collection',
      link: '/WC26',
    },
  },
  {
    id: 'SC26',
    words: {
      heading: 'Season End Sale',
      line: 'Hand-embroidered 2-piece suits from {lowest price}.',
      button_words: 'Shop the sale',
      link: '/SC26',
    },
  },
  {
    id: 'AC26',
    words: {
      heading: 'Autumn Collection 2026',
      line: 'Hand-embroidered 3-piece suits.',
      button_words: 'Shop the collection',
      link: '/AC26',
    },
  },
];

const SALE_COLLECTION_ID = 'SC26';

/** What staff write where a price belongs, so no price is ever typed outside Medusa. */
const PRICE_MARKER = '{lowest price}';

/** `/SC26?sort=price` -> `['SC26']`; the home page counts as the whole shop. */
function pathSegments(link) {
  const segments = link.split(/[?#]/)[0].split('/').filter(Boolean);
  return segments.length ? segments : [SHOP_SEGMENT];
}

function productsBehind(link, products) {
  const [segment, sku] = pathSegments(link);
  if (sku) return [findProduct(products, segment, sku)].filter(Boolean);
  if (segment.toLowerCase() === SHOP_SEGMENT) return products;
  return products.filter((product) => belongsToCollection(product, segment));
}

/**
 * The line with its price filled in from the products the slide's button opens. When none has
 * a price, "from {lowest price}" is left out, and any other wording around the marker drops the
 * whole line rather than show half a sentence.
 */
function lineWithPrice({ line, link }, products) {
  if (!line.includes(PRICE_MARKER)) return line;

  const prices = productsBehind(link, products)
    .map((product) => product.salePrice ?? product.price)
    .filter((price) => price > 0);
  if (prices.length) return line.replaceAll(PRICE_MARKER, formatPkr(Math.min(...prices)));

  const withoutPrice = line.replaceAll(` from ${PRICE_MARKER}`, '');
  return withoutPrice.includes(PRICE_MARKER) ? '' : withoutPrice;
}

/** Server-built slide data for the client hero carousel, in the order it shows. */
export function buildHeroSlides(collections = [], products = [], siteImages = {}) {
  return HERO_SLIDES.map(({ id, words: ownWords }, index) => {
    const collection = collections.find((entry) => entry.id === id);
    const site = siteImages[`hero-${index + 1}`];
    const words = site?.words ?? ownWords;
    const photo = site?.photo ?? {
      wideSrc: collectionWidePhoto(collection, id),
      phoneSrc: collectionPhonePhoto(collection, id),
      alt: '',
    };
    const opensSale = pathSegments(words.link)[0].toUpperCase() === SALE_COLLECTION_ID;

    return {
      id,
      position: site?.position ?? index + 1,
      href: words.link,
      heading: words.heading,
      tag: opensSale ? SALE_TAG_TEXT : null,
      line: lineWithPrice(words, products),
      cta: words.button_words,
      ...photo,
    };
  }).sort((a, b) => a.position - b.position);
}
