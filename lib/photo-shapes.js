import { aspectRatio, measureBannerSize } from './banner-dimensions.js';
import { DERIVATIVE_WIDTHS, derivedMediaUrl } from './media.js';

/**
 * Width / height of each product photo, in order, so the product page can hold the photo's own
 * space before the browser has it. A photo that cannot be measured is null and takes its shape
 * when it loads.
 *
 * The pre-built derivative is measured, never the original: a camera JPEG can be stored
 * sideways with an EXIF turn, and its header would then give the shape on its side.
 */
export async function measurePhotoRatios(images, options) {
  const [smallest] = DERIVATIVE_WIDTHS;
  return Promise.all(
    (images ?? []).map(async (src) =>
      aspectRatio(await measureBannerSize(derivedMediaUrl(src, smallest, 'webp'), options)),
    ),
  );
}
