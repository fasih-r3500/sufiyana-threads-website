/**
 * A banner's real shape: width and height, never one size declared for every banner.
 *
 * A banner declared at the wrong shape is a layout bug, not a cosmetic one: a landscape banner
 * declared as a portrait lays out tall and squeezes everything below it, and the browser is told
 * to download a source far larger than the box it paints into. So each banner carries its own
 * numbers, from the first source that has them:
 *
 *   1. Collection metadata, when the import recorded them there. The importer's own data file
 *      holds `banner.width` / `banner.height` (backend `migration/import/data/collection-extras.json`);
 *      when those reach collection metadata they arrive as `banner_width` / `banner_height`
 *      (also accepted as `banner_image_width` / `banner_image_height`, matching `banner_image`).
 *   2. Otherwise the image is measured once, from its own bytes, and the result is kept for
 *      the life of the process. Nothing is declared for a banner whose shape cannot be
 *      established: the surfacing page then keeps its previous fallback instead of guessing.
 *
 * Metadata is hand-editable, so a recorded size is untrusted input: two positive integers
 * within sane bounds or nothing.
 */

/** Image formats a media-host banner can plausibly be. Anything else is not measured. */
const MAX_DIMENSION = 20_000;

/** Enough of a file to hold the header for every format below, EXIF payload included. */
const MAX_HEADER_BYTES = 128 * 1024;

const MEASURE_TIMEOUT_MS = 8_000;
/** A measured shape is stable; the bytes behind a banner URL rarely change. */
const MEASURE_TTL_MS = 6 * 60 * 60 * 1000;
/** The same lifetime for the framework's own cache, so measuring never opts a page out of prerendering. */
const MEASURE_REVALIDATE_SECONDS = 6 * 60 * 60;
/** A failed measurement is retried sooner, but not on every render while the host is down. */
const MEASURE_FAILURE_TTL_MS = 5 * 60 * 1000;

const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** A positive whole number of pixels from a number or a numeric string, or null. */
function dimension(value) {
  const number =
    typeof value === 'number' ? value : typeof value === 'string' ? Number(value.trim()) : NaN;
  if (!Number.isInteger(number) || number <= 0 || number > MAX_DIMENSION) return null;
  return number;
}

function sizeOf(width, height) {
  const w = dimension(width);
  const h = dimension(height);
  return w && h ? { width: w, height: h } : null;
}

/** The key pairs a recorded banner shape may use, in precedence order. */
const SIZE_KEYS = [
  ['banner_width', 'banner_height'],
  ['banner_image_width', 'banner_image_height'],
];

/**
 * The banner shape the import recorded in collection metadata, or null.
 *
 * A partially recorded or nonsensical pair is treated as absent rather than half-trusted.
 */
export function parseRecordedBannerSize(metadata) {
  if (!isPlainObject(metadata)) return null;
  for (const [widthKey, heightKey] of SIZE_KEYS) {
    if (metadata[widthKey] === undefined && metadata[heightKey] === undefined) continue;
    const size = sizeOf(metadata[widthKey], metadata[heightKey]);
    if (size) return size;
  }
  return null;
}

const be16 = (bytes, at) => (bytes[at] << 8) | bytes[at + 1];
const be32 = (bytes, at) =>
  ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
const le16 = (bytes, at) => bytes[at] | (bytes[at + 1] << 8);
const le24 = (bytes, at) => bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);

/** PNG: the IHDR chunk always follows the 8-byte signature and its own 8-byte length/type. */
function pngSize(bytes) {
  if (bytes.length < 24) return null;
  return sizeOf(be32(bytes, 16), be32(bytes, 20));
}

/** GIF: the logical screen descriptor is fixed at offset 6. */
function gifSize(bytes) {
  if (bytes.length < 10) return null;
  return sizeOf(le16(bytes, 6), le16(bytes, 8));
}

/**
 * JPEG: walk the marker segments to the first Start Of Frame. The dimensions are not at a
 * fixed offset because EXIF and ICC segments sit in front of it, and either can be large.
 */
function jpegSize(bytes) {
  let at = 2;
  while (at + 9 < bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    // Standalone markers carry no length; padding fill bytes are 0xff.
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      at += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    const length = be16(bytes, at + 2);
    if (length < 2) return null;
    const isStartOfFrame =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isStartOfFrame) return sizeOf(be16(bytes, at + 7), be16(bytes, at + 5));
    at += 2 + length;
  }
  return null;
}

/** WebP: three chunk flavours, three ways of storing the same two numbers. */
function webpSize(bytes) {
  if (bytes.length < 30) return null;
  const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);

  if (chunk === 'VP8 ') {
    return sizeOf(le16(bytes, 26) & 0x3fff, le16(bytes, 28) & 0x3fff);
  }
  if (chunk === 'VP8L') {
    const bits = bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24);
    return sizeOf((bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1);
  }
  if (chunk === 'VP8X') {
    return sizeOf(le24(bytes, 24) + 1, le24(bytes, 27) + 1);
  }
  return null;
}

/**
 * The pixel size of an image from the first bytes of the file, or null.
 *
 * Pure and total: unknown, truncated or malformed bytes return null, never throw.
 */
export function imageSizeFromBytes(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 10) return null;

  try {
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return pngSize(bytes);
    }
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return jpegSize(bytes);
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return gifSize(bytes);
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45
    ) {
      return webpSize(bytes);
    }
  } catch {
    return null;
  }
  return null;
}

/** The first `limit` bytes of a response, then stop reading rather than take the whole file. */
async function readHead(response, limit) {
  const body = response.body;
  if (!body || typeof body.getReader !== 'function') {
    const buffer = new Uint8Array(await response.arrayBuffer());
    return buffer.subarray(0, limit);
  }

  const reader = body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (total < limit) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value.subarray(0, limit - total);
      chunks.push(chunk);
      total += chunk.length;
    }
  } finally {
    // A cancelled read is not an error: the header is all this needs.
    reader.cancel().catch(() => {});
  }

  const bytes = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.length;
  }
  return bytes;
}

/** url -> { at, size }, so a banner is measured once per process, not once per render. */
const measurements = new Map();

/** Test seam: drop every remembered measurement. */
export function clearBannerMeasurements() {
  measurements.clear();
}

/**
 * Measure one banner image, or null when its shape cannot be established.
 *
 * Only the header is downloaded (a range request, cancelled as soon as the header is in
 * hand), and both successes and failures are remembered so a broken banner cannot turn every
 * render into a network round trip.
 */
export async function measureBannerSize(url, { fetchImpl = fetch, now = () => Date.now() } = {}) {
  if (typeof url !== 'string' || !url) return null;

  const remembered = measurements.get(url);
  if (remembered) {
    const ttl = remembered.size ? MEASURE_TTL_MS : MEASURE_FAILURE_TTL_MS;
    if (now() - remembered.at < ttl) return remembered.size;
  }

  let size = null;
  try {
    const response = await fetchImpl(url, {
      headers: { Range: `bytes=0-${MAX_HEADER_BYTES - 1}` },
      signal: AbortSignal.timeout(MEASURE_TIMEOUT_MS),
      // Cached rather than `no-store`: a request-time fetch would opt the collection pages out
      // of prerendering for the sake of a header.
      next: { revalidate: MEASURE_REVALIDATE_SECONDS },
    });
    if (response.ok) size = imageSizeFromBytes(await readHead(response, MAX_HEADER_BYTES));
  } catch {
    size = null;
  }

  measurements.set(url, { at: now(), size });
  return size;
}

/** A banner's shape: recorded in metadata when the import had it, otherwise measured once. */
export async function resolveBannerSize(url, metadata, options) {
  return parseRecordedBannerSize(metadata) ?? (await measureBannerSize(url, options));
}

/** The aspect ratio (width / height) of a size, or null. */
export function aspectRatio(size) {
  if (!size || !size.width || !size.height) return null;
  return size.width / size.height;
}
