'use client';

import { useRef } from 'react';
import { useAutoplayVideo } from '@/components/Motion/useAutoplayAllowed';

const POSTER = '/videos/sufiyana-origins-poster.jpg';

/**
 * The About page's ambient film. Poster first, video only when the connection
 * can afford it (no data-saver, not 2g/slow-2g, no reduced-motion preference).
 */
export default function AboutAmbience({ className, videoClassName, veilClassName, grainClassName }) {
  const video = useRef(null);
  useAutoplayVideo(video);

  return (
    <div className={className} aria-hidden="true">
      <video
        ref={video}
        className={videoClassName}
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
