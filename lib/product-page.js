import { productKindKey } from './collection-banner.js';
import { effectiveUnitPrice } from './meta/core.js';

/**
 * Pure copy and layout rules for the product page (ST-60 Bag bar plan).
 *
 * The page renders these values so the wording, row rules and video placement
 * stay testable in Node without a browser.
 */

export const DESCRIPTION_STORAGE_KEY = 'sufiyana:product-description-open';
export const DESCRIPTION_ROW_ID = 'product-description-row';

// Runs as the row is parsed so a shopper's saved choice is on the DOM before
// first paint; the row CSS keys off data-open rather than a React class.
export const DESCRIPTION_INIT_SCRIPT =
  `(function(){try{var r=document.getElementById(${JSON.stringify(DESCRIPTION_ROW_ID)});` +
  `if(r&&window.localStorage.getItem(${JSON.stringify(DESCRIPTION_STORAGE_KEY)})==='1')` +
  `{r.setAttribute('data-open','true')}}catch(e){}})();`;

// Evaluating window.localStorage itself can throw SecurityError when storage is blocked,
// so callers read the property through this guard before the helpers' try/catch runs.
export function descriptionStorage(host) {
  try {
    return host?.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readDescriptionOpen(storage) {
  try {
    return storage?.getItem(DESCRIPTION_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeDescriptionOpen(storage, open) {
  try {
    storage?.setItem(DESCRIPTION_STORAGE_KEY, open ? '1' : '0');
  } catch {
    // Storage can be unavailable in private modes; the row still works this visit.
  }
}

const PIECE_TYPE_LABELS = {
  '2-PIECE-SUIT': '2-piece suit',
  '3-PIECE-SUIT': '3-piece suit',
  '2-PIECE-SUITS': '2-piece suit',
  '3-PIECE-SUITS': '3-piece suit',
};

/** Recognized 2- or 3-piece suit product types shown as "3-piece suit"; other
 * types such as DUPATTA or KURTI are not piece counts and return empty. */
export function pieceTypeLabel(typeValue) {
  const raw = typeof typeValue === 'string' ? typeValue.trim() : '';
  if (!raw) return '';
  return PIECE_TYPE_LABELS[raw.toUpperCase().replace(/[\s_]+/g, '-')] ?? '';
}

/** Fabric and embroidery from metadata.product_details, then Pieces from a recognized suit type. */
export function garmentLines({ details, productType } = {}) {
  const lines = [];
  const fabric = typeof details?.fabric === 'string' ? details.fabric.trim() : '';
  const embroidery = typeof details?.embroidery === 'string' ? details.embroidery.trim() : '';
  const pieces = pieceTypeLabel(productType);
  if (fabric) lines.push({ label: 'Fabric', value: fabric });
  if (embroidery) lines.push({ label: 'Embroidery', value: embroidery });
  if (pieces) lines.push({ label: 'Pieces', value: pieces });
  return lines;
}

/** Only a dupatta-only piece drops the shirt-length disclaimer line. Modest
 * pieces are filed as dupattas and labelled hijab by their subtitle, so both
 * kinds are non-shirt pieces. */
export function isDupattaOnly(product) {
  const kind = productKindKey(product);
  return kind === 'DUPATTA' || kind === 'HIJAB';
}

export const CARE_LINE = 'Dry clean and steam iron only';
export const COLOURS_LINE = 'Colours may look slightly different on your screen';
export const FABRIC_VARIATION_LINE =
  'Fabric pattern, laces, patchwork and handmade details may vary';
export const LENGTH_LINE = 'Shirt length varies by design';

export function disclaimerLines({ dupattaOnly = false } = {}) {
  const lines = [CARE_LINE, COLOURS_LINE, FABRIC_VARIATION_LINE];
  if (!dupattaOnly) lines.push(LENGTH_LINE);
  return lines;
}

export const FREE_DELIVERY_THRESHOLD = 20000;

export function productPrice(product) {
  return effectiveUnitPrice(product?.price, product?.salePrice);
}

export function deliverySummary(price) {
  return Number(price) >= FREE_DELIVERY_THRESHOLD
    ? 'Free delivery anywhere in Pakistan'
    : 'Free in Karachi';
}

export function deliveryAndPayment({ price, madeToOrder = false } = {}) {
  const free = Number(price) >= FREE_DELIVERY_THRESHOLD;
  const delivery = [
    { term: 'Karachi', detail: 'Free' },
    {
      term: 'Rest of Pakistan',
      detail: free
        ? 'Free on this piece. Orders under PKR 20,000 pay PKR 500.'
        : 'PKR 500, free on orders of PKR 20,000 or more.',
    },
    {
      term: 'Outside Pakistan',
      detail:
        'UK, USA, Canada, Qatar, UAE and more. We quote the courier rate on WhatsApp.',
    },
  ];
  if (madeToOrder) {
    delivery.push({
      term: 'When',
      detail: 'Made for you and sent in 2 to 3 weeks. We email you when it ships.',
    });
  }
  const payment = [
    { term: 'Cash on delivery', detail: 'Karachi addresses only.' },
    {
      term: 'Bank transfer',
      detail: 'Anywhere. Send the transfer screenshot on WhatsApp and we confirm your order.',
    },
  ];
  return { delivery, payment, note: 'Nothing is charged automatically.' };
}

export function isMadeToOrderPiece(product) {
  return Boolean(product?.madeToOrder) && Number(product?.stock ?? 0) <= 0 && !product?.soldOut;
}

/**
 * Plain paragraphs from a Medusa description. Markdown heading and emphasis
 * markers are dropped so a title line such as "Sardi ke Rang" reads as an
 * ordinary line, never as a heading or bold text.
 */
export function descriptionParagraphs(raw) {
  if (typeof raw !== 'string') return [];
  const normalized = raw.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];
  return normalized
    .split(/\n\s*\n+/)
    .map((block) =>
      block
        .split('\n')
        .map((line) =>
          line
            .replace(/^\s{0,3}#{1,6}\s+/, '')
            .replace(/^\s{0,3}>\s?/, '')
            .replace(/\*\*|__/g, '')
            .trim(),
        )
        .filter(Boolean)
        .join('\n'),
    )
    .filter(Boolean);
}

const YOUTUBE_PATTERN =
  /(?:youtube\.com\/(?:watch\?[^#]*\bv=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i;

export function youtubeVideoId(url) {
  if (typeof url !== 'string') return null;
  const match = url.match(YOUTUBE_PATTERN);
  return match ? match[1] : null;
}

export function youtubeEmbedUrl(url) {
  const id = youtubeVideoId(url);
  if (!id) return null;
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;
}

export function videoMimeType(url) {
  const clean = String(url ?? '').split(/[?#]/, 1)[0].toLowerCase();
  if (clean.endsWith('.webm')) return 'video/webm';
  return 'video/mp4';
}

/**
 * The product video when the store metadata carries one. The plan puts it
 * second in the gallery; without a cover the piece's second photo stands in.
 */
export function productVideo(product) {
  const url = typeof product?.videoUrl === 'string' ? product.videoUrl.trim() : '';
  if (!url) return null;
  const poster =
    (typeof product?.videoPosterUrl === 'string' && product.videoPosterUrl.trim()) ||
    product?.images?.[1] ||
    product?.images?.[0] ||
    '/suit.png';
  return {
    url,
    poster,
    embedUrl: youtubeEmbedUrl(url),
    position: 1,
  };
}

/** Gallery items in display order; the video slide is inserted at its position. */
export function gallerySlides(images = [], video = null) {
  const photos = (Array.isArray(images) && images.length > 0 ? images : ['/suit.png']).map(
    (src, index) => ({ type: 'photo', src, index }),
  );
  if (!video) return photos;
  const at = Math.max(0, Math.min(video.position ?? 1, photos.length));
  const slides = [...photos];
  slides.splice(at, 0, { type: 'video', video });
  return slides;
}

export function moreFromCollection({ product, products = [], limit = 4 } = {}) {
  const collectionId = String(product?.collectionId ?? '').toUpperCase();
  if (!collectionId) return [];
  return (Array.isArray(products) ? products : [])
    .filter(
      (entry) =>
        entry?.sku !== product.sku &&
        String(entry?.collectionId ?? '').toUpperCase() === collectionId,
    )
    .slice(0, limit);
}

export function stockLabel(product) {
  if (product?.soldOut) return 'Sold out';
  if (isMadeToOrderPiece(product)) return 'Made to order';
  const stock = Number(product?.stock ?? 0);
  if (stock <= 0) return '';
  return stock <= 5 ? `${stock} left` : 'In stock';
}
