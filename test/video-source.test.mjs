import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

const { MOBILE_MEDIA_QUERY, chooseVideoSource, shouldAutoplayVideo } = await import(
  '../lib/video-source.js'
);

// The storefront films each ship as a mobile/desktop pair of WebM and MP4
// encodes; the component asks these pure rules which single file to use.
const ORIGINS_CANDIDATES = [
  { src: '/videos/origins-360.webm', type: 'video/webm', media: 'mobile' },
  { src: '/videos/origins-360.mp4', type: 'video/mp4', media: 'mobile' },
  { src: '/videos/origins-720.webm', type: 'video/webm', media: 'desktop' },
  { src: '/videos/origins-720.mp4', type: 'video/mp4', media: 'desktop' },
];

const webmOnly = (type) => type === 'video/webm';
const mp4Only = (type) => type === 'video/mp4';
const everything = () => true;

describe('MOBILE_MEDIA_QUERY', () => {
  test('landscape phones match through coarse pointer and no hover', () => {
    assert.equal(
      MOBILE_MEDIA_QUERY,
      '(max-width: 768px), (hover: none) and (pointer: coarse)',
    );
  });
});

describe('chooseVideoSource', () => {
  test('mobile picks the mobile WebM encode when the browser supports it', () => {
    const chosen = chooseVideoSource(ORIGINS_CANDIDATES, { mobile: true, canPlayType: webmOnly });
    assert.equal(chosen.src, '/videos/origins-360.webm');
  });

  test('mobile falls back to the mobile MP4 encode when WebM is unsupported', () => {
    const chosen = chooseVideoSource(ORIGINS_CANDIDATES, { mobile: true, canPlayType: mp4Only });
    assert.equal(chosen.src, '/videos/origins-360.mp4');
  });

  test('desktop picks the desktop WebM encode and never the phone file', () => {
    const chosen = chooseVideoSource(ORIGINS_CANDIDATES, { mobile: false, canPlayType: everything });
    assert.equal(chosen.src, '/videos/origins-720.webm');
  });

  test('desktop falls back to the desktop MP4 encode when WebM is unsupported', () => {
    const chosen = chooseVideoSource(ORIGINS_CANDIDATES, { mobile: false, canPlayType: mp4Only });
    assert.equal(chosen.src, '/videos/origins-720.mp4');
  });

  test('a size-independent candidate (media omitted) is chosen on both viewports', () => {
    const candidates = [{ src: '/videos/modest-hero-montage.mp4', type: 'video/mp4' }];
    for (const mobile of [true, false]) {
      const chosen = chooseVideoSource(candidates, { mobile, canPlayType: mp4Only });
      assert.equal(chosen.src, '/videos/modest-hero-montage.mp4');
    }
  });

  test('returns null when no candidate matches the viewport or codec support', () => {
    assert.equal(
      chooseVideoSource(ORIGINS_CANDIDATES, { mobile: true, canPlayType: () => false }),
      null,
    );
    assert.equal(
      chooseVideoSource(
        [{ src: '/videos/origins-720.webm', type: 'video/webm', media: 'desktop' }],
        { mobile: true, canPlayType: everything },
      ),
      null,
    );
    assert.equal(chooseVideoSource([], { mobile: false, canPlayType: everything }), null);
  });

  test('skips malformed candidates instead of returning them', () => {
    const candidates = [
      null,
      { src: '', type: 'video/mp4' },
      { src: '/videos/no-type.mp4' },
      { src: '/videos/origins-720.mp4', type: 'video/mp4', media: 'desktop' },
    ];
    const chosen = chooseVideoSource(candidates, { mobile: false, canPlayType: mp4Only });
    assert.equal(chosen.src, '/videos/origins-720.mp4');
  });
});

describe('shouldAutoplayVideo', () => {
  const fastDesktop = { mobile: false, reducedMotion: false, saveData: false, effectiveType: '4g' };

  test('a fast desktop connection may start the film automatically', () => {
    assert.equal(shouldAutoplayVideo(fastDesktop), true);
    assert.equal(shouldAutoplayVideo({ ...fastDesktop, effectiveType: '' }), true);
  });

  test('phones never autoplay, even on a fast connection', () => {
    assert.equal(shouldAutoplayVideo({ ...fastDesktop, mobile: true }), false);
  });

  test('reduced motion keeps the film on its poster', () => {
    assert.equal(shouldAutoplayVideo({ ...fastDesktop, reducedMotion: true }), false);
  });

  test('data saver keeps the film on its poster', () => {
    assert.equal(shouldAutoplayVideo({ ...fastDesktop, saveData: true }), false);
  });

  test('slow connections keep the film on its poster', () => {
    for (const effectiveType of ['slow-2g', '2g', '3g']) {
      assert.equal(shouldAutoplayVideo({ ...fastDesktop, effectiveType }), false);
    }
  });
});
