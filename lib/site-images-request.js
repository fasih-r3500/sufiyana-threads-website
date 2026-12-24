import { cache } from 'react';
import { cookies, draftMode } from 'next/headers';
import { DEFAULT_OG_IMAGE } from './site.js';
import { readSiteImages, readSiteImagesPreview } from './site-images.js';

/** Holds the token of the preview link this browser opened, until the link expires. */
export const PREVIEW_COOKIE = 'st_site_preview';

/**
 * The site images for the page being built, read once per page. `preview` is null for
 * shoppers, `showing` in a private preview, and `ended` when its link no longer answers and
 * the page shows what shoppers see.
 */
export const getSiteImages = cache(async () => {
  const { isEnabled } = await draftMode();
  // cookies() makes a page render per request, so only a preview, which already does, reads it.
  if (!isEnabled) return { images: await readSiteImages(), preview: null };

  const token = (await cookies()).get(PREVIEW_COOKIE)?.value;
  const { images } = token ? await readSiteImagesPreview(token) : {};
  if (images) return { images, preview: 'showing' };
  return { images: await readSiteImages(), preview: 'ended' };
});

/** The picture a shared link carries when its page has none of its own. */
export async function getSharePicture() {
  const photo = (await getSiteImages()).images.share?.photo;
  return photo ? { url: photo.wideSrc, alt: photo.alt } : { url: DEFAULT_OG_IMAGE };
}

/** Reads nothing from the shop outside a preview, so the bag and checkout never wait on it. */
export async function getPreviewState() {
  const { isEnabled } = await draftMode();
  return isEnabled ? (await getSiteImages()).preview : null;
}
