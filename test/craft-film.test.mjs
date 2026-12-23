import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

process.env.NEXT_PUBLIC_MEDIA_BASE_URL = 'https://media.sufiyanathreads.com';

const { chooseVideoSource } = await import('../lib/video-source.js');
const {
  craftFilmAssets,
  craftFilmCandidates,
  shouldAutoPlayCraftFilm,
} = await import('../lib/craft-film.js');

const MEDIA = 'https://media.sufiyanathreads.com';

describe('shouldAutoPlayCraftFilm', () => {
  const fast = { reducedMotion: false, saveData: false, effectiveType: '4g' };

  test('phones and computers may autoplay on a fast connection', () => {
    assert.equal(shouldAutoPlayCraftFilm(fast), true);
    assert.equal(shouldAutoPlayCraftFilm({ ...fast, effectiveType: '' }), true);
  });

  test('reduced motion keeps the poster with a play button', () => {
    assert.equal(shouldAutoPlayCraftFilm({ ...fast, reducedMotion: true }), false);
  });

  test('data saver keeps the poster with a play button', () => {
    assert.equal(shouldAutoPlayCraftFilm({ ...fast, saveData: true }), false);
  });

  test('2G and 3G connections keep the poster with a play button', () => {
    for (const effectiveType of ['slow-2g', '2g', '3g']) {
      assert.equal(shouldAutoPlayCraftFilm({ ...fast, effectiveType }), false);
    }
  });
});

describe('craft film assets on the media host', () => {
  test('phone and computer films and posters live on the media host', () => {
    assert.deepEqual(craftFilmAssets(), {
      mobile: {
        video: `${MEDIA}/videos/embroidery-film-phone.mp4`,
        poster: `${MEDIA}/videos/embroidery-film-phone-poster.webp`,
      },
      desktop: {
        video: `${MEDIA}/videos/embroidery-film-720.mp4`,
        poster: `${MEDIA}/videos/embroidery-film-720-poster.webp`,
      },
    });
  });

  test('the phone and computer sources are one MP4 each, selected by viewport', () => {
    const candidates = craftFilmCandidates(craftFilmAssets());
    const mp4Only = (type) => type === 'video/mp4';
    const everything = () => true;

    assert.equal(
      chooseVideoSource(candidates, { mobile: true, canPlayType: mp4Only }).src,
      `${MEDIA}/videos/embroidery-film-phone.mp4`,
    );
    assert.equal(
      chooseVideoSource(candidates, { mobile: false, canPlayType: everything }).src,
      `${MEDIA}/videos/embroidery-film-720.mp4`,
    );
    assert.equal(
      chooseVideoSource(candidates, { mobile: true, canPlayType: () => false }),
      null,
    );
  });
});
