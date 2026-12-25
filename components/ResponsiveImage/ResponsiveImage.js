'use client';

import {
  createElement as h,
  forwardRef,
  Fragment,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  DERIVATIVE_WIDTHS,
  derivedLocalUrl,
  derivedMediaUrl,
  staffPhotoUrl,
} from '../../lib/media.js';

/**
 * Catalog photography served straight from the media host's pre-built derivatives.
 *
 * A remote media URL maps to `derived/w<width>/<path>.avif` and `.webp`; a photo staff
 * publish maps to the same files at the website's own address, and local pre-encoded
 * artwork to the same layout in `public/derived/`. The picture
 * offers AVIF first and WebP in the image srcset, while a source that cannot be
 * mapped (a local sample or logo) renders as a plain image. If a selected
 * derivative fails, the image falls back once to the original source.
 */

const FILL_STYLE = {
  position: 'absolute',
  height: '100%',
  width: '100%',
  left: 0,
  top: 0,
  right: 0,
  bottom: 0,
  color: 'transparent',
};

function srcSetFor(src, format, localDerivatives) {
  const entries = [];
  for (const width of DERIVATIVE_WIDTHS) {
    const url =
      staffPhotoUrl(src, width, format) ??
      derivedMediaUrl(src, width, format) ??
      (localDerivatives ? derivedLocalUrl(src, width, format) : null);
    if (url) entries.push(`${url} ${width}w`);
  }
  return entries.length === DERIVATIVE_WIDTHS.length ? entries.join(', ') : null;
}

export function responsiveSources(src, localDerivatives = false) {
  if (!src || typeof src !== 'string') return { avif: null, webp: null };
  return {
    avif: srcSetFor(src, 'avif', localDerivatives),
    webp: srcSetFor(src, 'webp', localDerivatives),
  };
}

const ResponsiveImage = forwardRef(function ResponsiveImage(
  {
    src,
    alt = '',
    sizes,
    width,
    height,
    fill = false,
    className,
    loading,
    fetchPriority,
    preload = false,
    localDerivatives = false,
    artSources,
    defaultMedia,
    blurDataURL,
    onLoad,
    onError,
    style,
    ...rest
  },
  ref,
) {
  const artKey = Array.isArray(artSources)
    ? artSources
        .map((entry) => `${entry?.media ?? ''}:${entry?.src ?? ''}:${entry?.localDerivatives ? 1 : 0}`)
        .join('|')
    : '';
  const failureKey = `${src}|${artKey}`;

  // Track which source set failed so a changed src starts fresh instead of staying on
  // the original URL for the rest of the mount.
  const [failedKey, setFailedKey] = useState(null);
  useEffect(() => {
    setFailedKey(null);
  }, [failureKey]);

  // A first-screen photo can fail before React is listening, and React never replays that
  // error, so it is raised again here. This must stay below the reset above, or be undone by it.
  const imageRef = useRef(null);
  useImperativeHandle(ref, () => imageRef.current);
  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth === 0) image.dispatchEvent(new Event('error'));
  }, []);

  const failed = failedKey === failureKey;
  const { avif, webp } = failed ? { avif: null, webp: null } : responsiveSources(src, localDerivatives);
  const effectiveLoading = loading ?? (preload ? 'eager' : 'lazy');

  const artEntries = [];
  if (!failed && Array.isArray(artSources)) {
    for (const entry of artSources) {
      if (!entry?.src || !entry?.media) continue;
      const local = entry.localDerivatives ?? localDerivatives;
      const sources = responsiveSources(entry.src, local);
      if (sources.avif && sources.webp) {
        artEntries.push({ ...entry, sources });
      }
    }
  }

  const imgStyle = {
    ...(fill ? FILL_STYLE : null),
    ...(blurDataURL
      ? {
          backgroundImage: `url(${JSON.stringify(blurDataURL)})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }
      : null),
    ...style,
  };
  const hasStyle = Object.keys(imgStyle).length > 0;

  const image = h('img', {
    ref: imageRef,
    src,
    alt,
    sizes: avif && webp ? sizes : undefined,
    srcSet: avif && webp ? webp : undefined,
    width: fill ? undefined : width,
    height: fill ? undefined : height,
    loading: effectiveLoading,
    decoding: 'async',
    fetchPriority,
    className,
    style: hasStyle ? imgStyle : undefined,
    onLoad,
    onError: (event) => {
      if (!failed && (avif && webp || artEntries.length > 0)) {
        setFailedKey(failureKey);
      }
      onError?.(event);
    },
    ...rest,
  });

  const responsive = Boolean(avif && webp);

  const preloadLinks =
    preload && !failed
      ? artEntries
          .map((entry) =>
            h('link', {
              key: `preload-${entry.media}-${entry.src}`,
              rel: 'preload',
              as: 'image',
              media: entry.media,
              type: 'image/avif',
              imageSrcSet: entry.sources.avif,
              imageSizes: entry.sizes ?? sizes,
              fetchPriority: fetchPriority ?? 'high',
            }),
          )
      : [];
  if (preload && !failed) {
    preloadLinks.push(
      h('link', {
        key: 'preload-default',
        rel: 'preload',
        as: 'image',
        ...(defaultMedia ? { media: defaultMedia } : null),
        ...(responsive
          ? { type: 'image/avif', imageSrcSet: avif, imageSizes: sizes }
          : { href: src }),
        fetchPriority: fetchPriority ?? 'high',
      }),
    );
  }

  // The picture wrapper also keeps React from auto-inserting its own eager
  // image preload; the preload links above are the intentional requests.
  const artSourceElements = [];
  for (const entry of artEntries) {
    artSourceElements.push(
      h('source', {
        key: `art-avif-${entry.media}-${entry.src}`,
        media: entry.media,
        type: 'image/avif',
        srcSet: entry.sources.avif,
        sizes: entry.sizes ?? sizes,
      }),
      h('source', {
        key: `art-webp-${entry.media}-${entry.src}`,
        media: entry.media,
        type: 'image/webp',
        srcSet: entry.sources.webp,
        sizes: entry.sizes ?? sizes,
      }),
    );
  }

  return h(
    Fragment,
    null,
    preloadLinks,
    h(
      'picture',
      { style: { display: 'contents' } },
      ...artSourceElements,
      responsive ? h('source', { key: 'default-avif', type: 'image/avif', srcSet: avif, sizes }) : null,
      image,
    ),
  );
});

export default ResponsiveImage;
