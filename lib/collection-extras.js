import { MEDIA_BASE_URL, rewriteMediaHost } from './media.js';

/**
 * Collection presentation metadata: the banner and the size chart.
 *
 * The importer owns this contract (backend `migration/import/lib/collection-extras.mjs`):
 *
 *   collection.metadata.banner_image        https URL on the media host (collection card art)
 *   collection.metadata.banner_wide_image   https URL on the media host (banner and desktop hero)
 *   collection.metadata.banner_phone_image  https URL on the media host (phone hero)
 *   collection.metadata.size_chart          { scope, unit, caption, sizes[], rows[{label, values[]}] }
 *   product.metadata.size_chart        the same shape, for a chart that belongs to one product
 *   either size_chart                  { scope, hidden: true } takes the Size guide off the page
 *
 * The keys and the chart shape are identical on both sides: no translation layer, no
 * per-collection code. A chart rendered on a product page is the product's own chart when it
 * has one, otherwise its collection's (the product-level chart wins).
 *
 * Store metadata is untrusted input: it is hand-editable in the Medusa admin and may be
 * partial, stale or malformed. Everything here validates the shape and returns null for
 * anything it cannot render, so a page shows nothing at all instead of throwing, drawing a
 * broken image, or printing an empty table.
 */

const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** A trimmed, non-empty string, or '' for anything else. */
function cleanString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

let cachedMediaHost;

/** The one remote media host catalog photography and banners are served from (lib/media.js). */
function mediaHost() {
  if (cachedMediaHost === undefined) {
    try {
      cachedMediaHost = new URL(MEDIA_BASE_URL).host;
    } catch {
      cachedMediaHost = null;
    }
  }
  return cachedMediaHost;
}

/**
 * The collection banner URL, or null.
 *
 * The contract says the URL is already on the media host. A URL on any other host is
 * rejected rather than rendered, which would leave a broken card; an object-storage URL is
 * first pointed at the media domain the same way product photography is (lib/media.js).
 */
export function parseBannerImage(value) {
  const raw = cleanString(value);
  if (!raw) return null;

  let url;
  try {
    url = new URL(rewriteMediaHost(raw));
  } catch {
    return null;
  }

  if (url.protocol !== 'https:') return null;
  const expected = mediaHost();
  if (!expected || url.host !== expected) return null;
  // A bare origin is not an image, and would render as a broken card.
  if (url.pathname === '/' || url.pathname === '') return null;

  return url.href;
}

/** A chart cell is a number or a string (e.g. a range like "30–36"); everything else drops the chart. */
function parseCell(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'string') return value.trim();
  return null;
}

/**
 * One validated size chart, or null.
 *
 * A chart needs at least one size column and one row, and every row needs one value per
 * size, otherwise there is nothing honest to render. `caption` and `unit` are kept as the
 * importer wrote them (trimmed), and `scope` is metadata only — it never changes how the
 * chart is rendered.
 */
export function parseSizeChart(value) {
  if (!isPlainObject(value)) return null;

  const sizes = Array.isArray(value.sizes) ? value.sizes.map(cleanString) : [];
  if (sizes.length === 0 || sizes.some((size) => !size)) return null;

  if (!Array.isArray(value.rows) || value.rows.length === 0) return null;

  const rows = [];
  for (const row of value.rows) {
    if (!isPlainObject(row)) return null;

    const label = cleanString(row.label);
    if (!label) return null;
    if (!Array.isArray(row.values) || row.values.length !== sizes.length) return null;

    const values = row.values.map(parseCell);
    if (values.some((cell) => cell === null)) return null;

    rows.push({ label, values });
  }

  return {
    scope: value.scope === 'product' || value.scope === 'collection' ? value.scope : null,
    unit: cleanString(value.unit) || null,
    caption: cleanString(value.caption) || null,
    sizes,
    rows,
  };
}

const isHiddenMark = (value) => isPlainObject(value) && value.hidden === true;

/**
 * Whether a product page leaves out its Size guide: the product's own chart is marked
 * hidden, or the product has no valid chart and its collection's is marked hidden. This is
 * separate from `resolveSizeChart` returning null, which means "show the standard chart".
 */
export function isSizeGuideHidden(productMetadata, collectionMetadata) {
  const own = productMetadata?.size_chart;
  if (isHiddenMark(own)) return true;
  return !parseSizeChart(own) && isHiddenMark(collectionMetadata?.size_chart);
}

/**
 * The chart a product page shows: the product's own chart when it has a valid one,
 * otherwise its collection's. A malformed product chart is treated as absent rather than
 * hiding a good collection chart.
 */
export function resolveSizeChart(productMetadata, collectionMetadata) {
  return (
    parseSizeChart(productMetadata?.size_chart) ?? parseSizeChart(collectionMetadata?.size_chart)
  );
}
