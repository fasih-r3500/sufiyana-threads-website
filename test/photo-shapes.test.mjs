import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';

const { clearBannerMeasurements } = await import('../lib/banner-dimensions.js');
const { measurePhotoRatios } = await import('../lib/photo-shapes.js');

const MEDIA = 'https://media.sufiyanathreads.com';
const TOOFAN = `${MEDIA}/DSC04813-01MA6RXQF18GCQ6X7160GDHBVN.JPG`;
const ZAITOON = `${MEDIA}/NB/ST-NB-001/IMG_5888.JPG`;
const ZAITOON_WIDE = `${MEDIA}/NB/ST-NB-001/IMG_5898.JPG`;

/**
 * The first 30 bytes the media host serves for each photo's 320 px WebP. The originals are left
 * out on purpose: Toofan's camera file is stored on its side (3008 x 1688 with an EXIF turn).
 */
const SERVED = new Map([
  [
    `${MEDIA}/derived/w320/DSC04813-01MA6RXQF18GCQ6X7160GDHBVN.JPG.webp`, // 320 x 570
    '52494646c85b00005745425056503820bc5b000050a8019d012a40013a02',
  ],
  [
    `${MEDIA}/derived/w320/NB/ST-NB-001/IMG_5888.JPG.webp`, // 320 x 480
    '52494646003300005745425056503820f4320000903e019d012a4001e001',
  ],
  [
    `${MEDIA}/derived/w320/NB/ST-NB-001/IMG_5898.JPG.webp`, // 320 x 213
    '524946461e1f00005745425056503820121f000030b6009d012a4001d500',
  ],
]);

const mediaHost = async (url) =>
  SERVED.has(url)
    ? new Response(Buffer.from(SERVED.get(url), 'hex'), { status: 206 })
    : new Response('Not found', { status: 404 });

// Intent: the shop owner chose product photos shown edge to edge, each in its own shape, with the
// space held before the photo loads. The page can only do that if it knows each shape up front.
describe('product photo shapes', () => {
  beforeEach(() => clearBannerMeasurements());

  test('each photo gets its upright shape, in gallery order', async () => {
    const ratios = await measurePhotoRatios([ZAITOON, ZAITOON_WIDE, TOOFAN], {
      fetchImpl: mediaHost,
    });
    assert.deepEqual(
      ratios.map((ratio) => ratio?.toFixed(3)),
      ['0.667', '1.502', '0.561'],
    );
  });

  test('a photo that cannot be measured is null and does not disturb its neighbours', async () => {
    const ratios = await measurePhotoRatios(
      [`${MEDIA}/NB/ST-NB-001/missing.JPG`, '/suit.png', ZAITOON],
      { fetchImpl: mediaHost },
    );
    assert.deepEqual(ratios, [null, null, 320 / 480]);
  });
});
