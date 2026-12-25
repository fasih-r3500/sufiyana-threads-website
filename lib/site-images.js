import { parseBannerImage } from './collection-extras.js';

/**
 * The photos and hero words staff publish on the Site images page of the shop admin.
 *
 * `GET /store/site-images` answers `{ now, places: { "hero-1": { live, next }, ... } }` for the
 * three hero slides, each collection's banner and card, the About picture, the link-sharing
 * picture and, once the shop offers them, the menu photos. A place without a photo or words of its own means the website shows what it showed
 * before: the collection's metadata photo, then the file shipped here.
 *
 * The answer is kept for a minute, like the pages, so a published photo shows one to three
 * minutes later on a page people are opening. Scheduled changes come with the answer and are
 * picked by the clock while a page is built, so they need no request at the exact moment.
 */

const BACKEND_URL = (process.env.MEDUSA_BACKEND_URL ?? '').replace(/\/+$/, '');
const PUBLISHABLE_KEY = process.env.MEDUSA_PUBLISHABLE_KEY ?? '';

// The first attempt is long enough to wake a sleeping shop machine, and both together end
// before the 60 seconds Next.js gives one page at build time.
const REQUEST_TIMEOUT_MS = 25_000;
const ATTEMPTS = 2;
const REVALIDATE_SECONDS = 60;

let lastAnswer = null;

function request(path, options) {
  return fetch(`${BACKEND_URL}${path}`, {
    headers: { 'x-publishable-api-key': PUBLISHABLE_KEY },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    ...options,
  });
}

/**
 * `live` holds until the next span begins. Its own `from` is not compared, because the shop's
 * clock can run a moment ahead of this one and a photo published now would then match nothing.
 */
function spanAt(place, now) {
  return (place.next ?? []).reduce(
    (current, span) => (Date.parse(span.from) <= now ? span : current),
    place.live,
  );
}

/** One address that cannot be shown drops the pair, so a phone and a computer never disagree. */
function photoOf(span) {
  const wideSrc = parseBannerImage(span.wide_url);
  const phoneSrc = span.phone_url ? parseBannerImage(span.phone_url) : wideSrc;
  if (!wideSrc || !phoneSrc) return null;
  return { wideSrc, phoneSrc, alt: span.alt_text ?? '' };
}

/** `{ "<place>": { photo, words, position } }` as each place stands at `now`. */
export function siteImagesAt(answer, now) {
  return Object.fromEntries(
    Object.entries(answer?.places ?? {}).map(([key, place]) => {
      const span = spanAt(place, now);
      return [key, { photo: photoOf(span), words: span.words, position: span.position }];
    }),
  );
}

/** What shoppers see now. Never throws: without an answer every place keeps its own photo. */
export async function readSiteImages() {
  if (!BACKEND_URL || !PUBLISHABLE_KEY) return {};

  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    try {
      const response = await request('/store/site-images', {
        next: { revalidate: REVALIDATE_SECONDS },
      });
      if (!response.ok) continue;
      const answer = await response.json();
      const images = siteImagesAt(answer, Date.now());
      lastAnswer = answer;
      return images;
    } catch {
      // The next attempt, then the last answer this server could read.
    }
  }
  return siteImagesAt(lastAnswer, Date.now());
}

/**
 * Has the shop check the token of a preview link. A good one answers `{ images, path,
 * expiresAt }`, with the unpublished version among the images; anything else `{ problem }`,
 * which is `expired`, `invalid` or `unavailable`.
 */
export async function readSiteImagesPreview(token) {
  if (!BACKEND_URL || !PUBLISHABLE_KEY) return { problem: 'unavailable' };

  try {
    const response = await request(
      `/store/site-images/preview?token=${encodeURIComponent(token)}`,
      { cache: 'no-store' },
    );
    const answer = await response.json();
    if (response.status === 403) {
      return { problem: answer.code === 'preview_expired' ? 'expired' : 'invalid' };
    }
    if (!response.ok) return { problem: 'unavailable' };
    return {
      images: siteImagesAt(answer, Date.now()),
      path: answer.path,
      expiresAt: new Date(answer.expires_at),
    };
  } catch {
    return { problem: 'unavailable' };
  }
}
