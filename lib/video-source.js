/**
 * Pure video-source and playback-policy rules for the storefront films.
 *
 * The components probe matchMedia and HTMLMediaElement.canPlayType and pass
 * plain values in, so the decisions stay testable in Node without a browser.
 */

// Width alone treats a landscape phone as desktop; coarse pointer with no
// hover keeps touch devices on the phone encode and poster at any width.
export const MOBILE_MEDIA_QUERY = '(max-width: 768px), (hover: none) and (pointer: coarse)';

const SLOW_CONNECTIONS = new Set(['slow-2g', '2g', '3g']);

/**
 * Pick exactly one candidate for the current viewport and codec support.
 *
 * A candidate is { src, type, media }, where media is 'mobile', 'desktop' or
 * omitted for both. Candidates are tried in order, so the smaller codec can be
 * listed first and the browser's own canPlayType answer decides the fallback.
 * Returns the winning candidate, or null when nothing is playable.
 */
export function chooseVideoSource(candidates, { mobile, canPlayType }) {
  if (!Array.isArray(candidates)) return null;
  const canPlay = typeof canPlayType === 'function' ? canPlayType : () => false;

  for (const candidate of candidates) {
    if (!candidate || typeof candidate.src !== 'string' || candidate.src === '') continue;
    const media = candidate.media ?? 'all';
    if (media === 'mobile' && !mobile) continue;
    if (media === 'desktop' && mobile) continue;
    if (typeof candidate.type !== 'string' || candidate.type === '') continue;
    if (!canPlay(candidate.type)) continue;
    return candidate;
  }

  return null;
}

/**
 * Autoplay is only for a fast desktop connection with motion allowed. Phones,
 * reduced motion, data saver and slow connections stay on the poster with an
 * explicit play control.
 */
export function shouldAutoplayVideo({ mobile, reducedMotion, saveData, effectiveType }) {
  if (mobile) return false;
  if (reducedMotion) return false;
  if (saveData) return false;
  if (SLOW_CONNECTIONS.has(effectiveType ?? '')) return false;
  return true;
}
