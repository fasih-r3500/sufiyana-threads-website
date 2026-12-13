import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

const {
  clearBannerMeasurements,
  imageSizeFromBytes,
  measureBannerSize,
  parseRecordedBannerSize,
  resolveBannerSize,
} = await import('../lib/banner-dimensions.js');
const { collectionBannerSizes, collectionCardSizes } = await import('../lib/collections.js');

const MEDIA = 'https://media.sufiyanathreads.com';

/* -------------------------------------------------------------------------- */
/* Image bytes, built by hand so the parsers are exercised on real headers     */
/* -------------------------------------------------------------------------- */

const push16be = (parts, value) => parts.push((value >> 8) & 0xff, value & 0xff);
const push16le = (parts, value) => parts.push(value & 0xff, (value >> 8) & 0xff);
const push32be = (parts, value) =>
  parts.push((value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff);
const push24le = (parts, value) =>
  parts.push(value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff);

/** A PNG header: signature, then the IHDR chunk carrying the two numbers. */
function png(width, height) {
  const parts = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  push32be(parts, 13);
  parts.push(0x49, 0x48, 0x44, 0x52);
  push32be(parts, width);
  push32be(parts, height);
  parts.push(8, 2, 0, 0, 0);
  push32be(parts, 0);
  return Uint8Array.from(parts);
}

/** A JPEG header with an EXIF-sized APP1 segment in front of the frame header. */
function jpeg(width, height, { padding = 64 } = {}) {
  const parts = [0xff, 0xd8];
  // APP1 "Exif", the segment that pushes the frame header off a fixed offset.
  const app = [0x45, 0x78, 0x69, 0x66, 0, 0, ...Array.from({ length: padding }, () => 0)];
  parts.push(0xff, 0xe1);
  push16be(parts, app.length + 2);
  parts.push(...app);
  // SOF0: length, precision, height, width, components.
  parts.push(0xff, 0xc0);
  push16be(parts, 17);
  parts.push(8);
  push16be(parts, height);
  push16be(parts, width);
  parts.push(3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1);
  parts.push(0xff, 0xd9);
  return Uint8Array.from(parts);
}

/** A GIF logical screen descriptor. */
function gif(width, height) {
  const parts = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61];
  push16le(parts, width);
  push16le(parts, height);
  parts.push(0, 0, 0);
  return Uint8Array.from(parts);
}

/** An extended WebP (`VP8X`) header, which stores both numbers minus one. */
function webp(width, height) {
  const parts = [0x52, 0x49, 0x46, 0x46];
  push32be(parts, 0);
  parts.push(0x57, 0x45, 0x42, 0x50);
  parts.push(0x56, 0x50, 0x38, 0x58);
  push32be(parts, 10);
  parts.push(0, 0, 0, 0);
  push24le(parts, width - 1);
  push24le(parts, height - 1);
  return Uint8Array.from(parts);
}

/** A response whose body yields `bytes` in one chunk and records that it was cancelled. */
function responseOf(bytes, { ok = true, cancel = () => {} } = {}) {
  return {
    ok,
    body: {
      getReader() {
        let sent = false;
        return {
          async read() {
            if (sent) return { done: true, value: undefined };
            sent = true;
            return { done: false, value: bytes };
          },
          async cancel() {
            cancel();
          },
        };
      },
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Recorded metadata                                                           */
/* -------------------------------------------------------------------------- */

describe('a recorded banner shape is untrusted metadata', () => {
  test('numbers and numeric strings are accepted', () => {
    assert.deepEqual(parseRecordedBannerSize({ banner_width: 1367, banner_height: 2048 }), {
      width: 1367,
      height: 2048,
    });
    assert.deepEqual(parseRecordedBannerSize({ banner_width: '2000', banner_height: '1000' }), {
      width: 2000,
      height: 1000,
    });
  });

  test('the banner_image_* spelling is accepted too', () => {
    assert.deepEqual(
      parseRecordedBannerSize({ banner_image_width: 2400, banner_image_height: 900 }),
      { width: 2400, height: 900 },
    );
  });

  test('a half-recorded, zero, negative, fractional or oversized pair is rejected', () => {
    assert.equal(parseRecordedBannerSize({ banner_width: 1367 }), null);
    assert.equal(parseRecordedBannerSize({ banner_height: 2048 }), null);
    assert.equal(parseRecordedBannerSize({ banner_width: 0, banner_height: 2048 }), null);
    assert.equal(parseRecordedBannerSize({ banner_width: -10, banner_height: 2048 }), null);
    assert.equal(parseRecordedBannerSize({ banner_width: 13.67, banner_height: 2048 }), null);
    assert.equal(parseRecordedBannerSize({ banner_width: 99999, banner_height: 2048 }), null);
    assert.equal(parseRecordedBannerSize({ banner_width: 'wide', banner_height: 'tall' }), null);
  });

  test('absent or non-object metadata records nothing', () => {
    assert.equal(parseRecordedBannerSize(undefined), null);
    assert.equal(parseRecordedBannerSize(null), null);
    assert.equal(parseRecordedBannerSize({}), null);
    assert.equal(parseRecordedBannerSize('1367x2048'), null);
    assert.equal(parseRecordedBannerSize([1367, 2048]), null);
  });
});

/* -------------------------------------------------------------------------- */
/* Measuring the bytes                                                         */
/* -------------------------------------------------------------------------- */

describe('a banner is measured from its own bytes', () => {
  test('PNG, GIF, WebP and JPEG headers give their own shape', () => {
    assert.deepEqual(imageSizeFromBytes(png(1367, 2048)), { width: 1367, height: 2048 });
    assert.deepEqual(imageSizeFromBytes(gif(600, 900)), { width: 600, height: 900 });
    assert.deepEqual(imageSizeFromBytes(webp(2400, 900)), { width: 2400, height: 900 });
    assert.deepEqual(imageSizeFromBytes(jpeg(2000, 1000)), { width: 2000, height: 1000 });
  });

  test('a JPEG with a long EXIF segment in front of the frame is still measured', () => {
    assert.deepEqual(imageSizeFromBytes(jpeg(1920, 640, { padding: 4096 })), {
      width: 1920,
      height: 640,
    });
  });

  test('garbage, a truncated header and an unknown format measure as nothing', () => {
    assert.equal(imageSizeFromBytes(Uint8Array.from([1, 2, 3])), null);
    assert.equal(imageSizeFromBytes(Uint8Array.from([0x89, 0x50, 0x4e, 0x47])), null);
    assert.equal(imageSizeFromBytes(jpeg(2000, 1000).subarray(0, 20)), null);
    assert.equal(imageSizeFromBytes(Uint8Array.from('not an image at all'.split('').map((c) => c.charCodeAt(0)))), null);
    assert.equal(imageSizeFromBytes('png'), null);
    assert.equal(imageSizeFromBytes(null), null);
  });
});

describe('measurement happens once and never throws', () => {
  test('the header is requested by range and the read is cancelled after it', async () => {
    clearBannerMeasurements();
    const calls = [];
    let cancelled = false;
    const size = await measureBannerSize(`${MEDIA}/collection-banner-WC26.jpg`, {
      fetchImpl: async (url, options) => {
        calls.push({ url, options });
        return responseOf(jpeg(1367, 2048), { cancel: () => (cancelled = true) });
      },
    });

    assert.deepEqual(size, { width: 1367, height: 2048 });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].options.headers.Range, 'bytes=0-131071');
    // Cached, not `no-store`: a request-time fetch would opt the collection pages out of
    // prerendering for the sake of reading one header.
    assert.ok(calls[0].options.next.revalidate > 0);
    assert.equal(cancelled, true);
  });

  test('a second render reuses the measurement instead of fetching again', async () => {
    clearBannerMeasurements();
    let fetches = 0;
    const fetchImpl = async () => {
      fetches += 1;
      return responseOf(png(1000, 500));
    };

    assert.deepEqual(await measureBannerSize(`${MEDIA}/b.jpg`, { fetchImpl }), {
      width: 1000,
      height: 500,
    });
    assert.deepEqual(await measureBannerSize(`${MEDIA}/b.jpg`, { fetchImpl }), {
      width: 1000,
      height: 500,
    });
    assert.equal(fetches, 1);
  });

  test('a failed measurement is null, and is not retried on every render', async () => {
    clearBannerMeasurements();
    let fetches = 0;
    const failing = async () => {
      fetches += 1;
      throw new Error('network down');
    };

    assert.equal(await measureBannerSize(`${MEDIA}/b.jpg`, { fetchImpl: failing }), null);
    assert.equal(await measureBannerSize(`${MEDIA}/b.jpg`, { fetchImpl: failing }), null);
    assert.equal(fetches, 1);
  });

  test('an error response, or bytes that are not an image, measure as nothing', async () => {
    clearBannerMeasurements();
    assert.equal(
      await measureBannerSize(`${MEDIA}/a.jpg`, { fetchImpl: async () => responseOf(png(1, 1), { ok: false }) }),
      null,
    );
    assert.equal(
      await measureBannerSize(`${MEDIA}/b.jpg`, {
        fetchImpl: async () => responseOf(Uint8Array.from([0x3c, 0x21, 0x44, 0x4f, 0x43])),
      }),
      null,
    );
  });

  test('an expired measurement is taken again', async () => {
    clearBannerMeasurements();
    let fetches = 0;
    let clock = 0;
    const fetchImpl = async () => {
      fetches += 1;
      return responseOf(png(1000, 500));
    };

    await measureBannerSize(`${MEDIA}/c.jpg`, { fetchImpl, now: () => clock });
    clock += 7 * 60 * 60 * 1000;
    await measureBannerSize(`${MEDIA}/c.jpg`, { fetchImpl, now: () => clock });
    assert.equal(fetches, 2);
  });

  test('recorded metadata wins over measuring the image', async () => {
    clearBannerMeasurements();
    let fetches = 0;
    const size = await resolveBannerSize(
      `${MEDIA}/d.jpg`,
      { banner_width: 2400, banner_height: 900 },
      {
        fetchImpl: async () => {
          fetches += 1;
          return responseOf(png(10, 10));
        },
      },
    );

    assert.deepEqual(size, { width: 2400, height: 900 });
    assert.equal(fetches, 0);
  });
});

/* -------------------------------------------------------------------------- */
/* Width hints                                                                 */
/* -------------------------------------------------------------------------- */

describe('the width hint follows the width the banner is painted at', () => {
  test('a portrait banner contained in the 40rem box asks for the contained width', () => {
    const hint = collectionBannerSizes({ width: 1367, height: 2048 });

    // 640px tall box at a 0.667 aspect paints ~427px wide, not the 1216px content width.
    assert.match(hint, /\(max-width: 768px\) calc\(100vw - 2\.5rem\), 427px$/);
  });

  test('a landscape banner asks for the content width, because it fills the box', () => {
    const hint = collectionBannerSizes({ width: 2400, height: 900 });

    assert.match(hint, /, 1216px$/);
  });

  test('a phone asks for the padded viewport width at both shapes', () => {
    assert.match(collectionBannerSizes({ width: 2400, height: 900 }), /^\(max-width: 768px\) calc\(100vw - 2\.5rem\)/);
    assert.match(collectionBannerSizes({ width: 1367, height: 2048 }), /^\(max-width: 768px\) calc\(100vw - 2\.5rem\)/);
  });

  test('a card asks for one card width, not a third of the viewport', () => {
    const six = collectionCardSizes(6);
    const five = collectionCardSizes(5);

    // Six cards in the 1216px content width: (1216 - 5*20) / 6 = 186px, far below 33vw.
    assert.match(six, /\(min-width: 1280px\) 186px/);
    assert.match(five, /\(min-width: 1280px\) 227px/);
    assert.match(six, /\(max-width: 640px\) calc\(100vw - 20px\)/);
    assert.match(six, /\(max-width: 1024px\) calc\(\(100vw - 84px\) \/ 2\)/);
  });

  test('a nonsense card count still produces one usable hint', () => {
    assert.match(collectionCardSizes(0), /\(min-width: 1280px\) 1216px/);
    assert.match(collectionCardSizes(undefined), /\(min-width: 1280px\) 1216px/);
  });
});
