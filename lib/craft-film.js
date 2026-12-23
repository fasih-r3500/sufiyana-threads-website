/**
 * Playback policy and asset addresses for the hand embroidery film in
 * How each piece is made (components/HomeCraft/HomeFilm.jsx).
 *
 * This film has its own rule: it may autoplay muted and inline on phones and
 * computers once the page has loaded and the film is near view. The About
 * page's origins film and product videos keep the stricter rule in
 * lib/video-source.js. The film's encodes and posters are served from the
 * shop's media host (R2) so plays do not count against the website host's
 * transfer allowance.
 */
import { MEDIA_BASE_URL } from './media.js';

const SLOW_CONNECTIONS = new Set(['slow-2g', '2g', '3g']);

/**
 * Autoplay is allowed on any viewport, phones included, unless the visitor
 * asked for reduced motion, turned on data saver or is on a 2G/3G connection.
 * A browser that refuses play() still falls back to the poster with a button.
 */
export function shouldAutoPlayCraftFilm({ reducedMotion, saveData, effectiveType }) {
  if (reducedMotion) return false;
  if (saveData) return false;
  if (SLOW_CONNECTIONS.has(effectiveType ?? '')) return false;
  return true;
}

/** Media-host URLs for the phone (614 x 720) and computer (1280 x 720) film pairs. */
export function craftFilmAssets(mediaBase = MEDIA_BASE_URL) {
  const base = String(mediaBase).replace(/\/+$/, '');
  return {
    mobile: {
      video: `${base}/videos/embroidery-film-phone.mp4`,
      poster: `${base}/videos/embroidery-film-phone-poster.webp`,
    },
    desktop: {
      video: `${base}/videos/embroidery-film-720.mp4`,
      poster: `${base}/videos/embroidery-film-720-poster.webp`,
    },
  };
}

/** The two MP4 candidates chooseVideoSource picks between once per viewport. */
export function craftFilmCandidates(assets = craftFilmAssets()) {
  return [
    { src: assets.mobile.video, type: 'video/mp4', media: 'mobile' },
    { src: assets.desktop.video, type: 'video/mp4', media: 'desktop' },
  ];
}
