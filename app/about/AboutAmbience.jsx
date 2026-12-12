'use client';

import useAutoplayAllowed from '@/components/Motion/useAutoplayAllowed';

const POSTER = '/videos/sufiyana-origins-poster.jpg';

/**
 * The About page's ambient film. Poster first, video only when the connection
 * can afford it (no data-saver, not 2g/slow-2g, no reduced-motion preference).
 */
export default function AboutAmbience({ className, videoClassName, veilClassName, grainClassName }) {
  const autoplayAllowed = useAutoplayAllowed();

  return (
    <div className={className} aria-hidden="true">
      <video
        className={videoClassName}
        autoPlay={autoplayAllowed}
        loop
        muted
        playsInline
        preload="none"
        poster={POSTER}
      >
        <source src="/videos/sufiyana-origins.mp4" type="video/mp4" />
      </video>
      <div className={veilClassName} />
      <div className={grainClassName} />
    </div>
  );
}
