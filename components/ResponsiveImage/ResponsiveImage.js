'use client';

import { createElement as h, forwardRef, Fragment, useEffect, useState } from 'react';
import {
  DERIVATIVE_WIDTHS,
  derivedLocalUrl,
  derivedMediaUrl,
} from '../../lib/media.js';

/**
 * Catalog photography served straight from the media host's pre-built derivatives.
 *
 * A remote media URL maps to `derived/w<width>/<path>.avif` and `.webp`; local
 * pre-encoded artwork maps to the same layout in `public/derived/`. The picture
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
    blurDataURL,
    onLoad,
    onError,
    style,
    ...rest
  },
  ref,
) {
  // Track which source failed so a changed src starts fresh instead of staying on
  // the original URL for the rest of the mount.
  const [failedSrc, setFailedSrc] = useState(null);
  useEffect(() => {
    setFailedSrc(null);
  }, [src]);
  const failed = failedSrc !== null && failedSrc === src;
  const { avif, webp } = failed ? { avif: null, webp: null } : responsiveSources(src, localDerivatives);
  const effectiveLoading = loading ?? (preload ? 'eager' : 'lazy');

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
    ref,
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
      if (!failed && avif && webp) {
        setFailedSrc(src);
      }
      onError?.(event);
    },
    ...rest,
  });

  const responsive = Boolean(avif && webp);
  const preloadLink =
    preload && !failed
      ? h('link', {
          key: 'preload',
          rel: 'preload',
          as: 'image',
          ...(responsive
            ? { type: 'image/avif', imageSrcSet: avif, imageSizes: sizes }
            : { href: src }),
          fetchPriority: fetchPriority ?? 'high',
        })
      : null;

  // The picture wrapper also keeps React from auto-inserting its own eager
  // image preload; the preload link above is the one intentional request.
  return h(
    Fragment,
    null,
    preloadLink,
    h(
      'picture',
      { style: { display: 'contents' } },
      responsive ? h('source', { type: 'image/avif', srcSet: avif, sizes }) : null,
      image,
    ),
  );
});

export default ResponsiveImage;
