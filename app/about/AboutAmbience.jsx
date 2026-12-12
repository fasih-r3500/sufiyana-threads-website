'use client';

import { useRef } from 'react';
import { useAutoplayVideo } from '@/components/Motion/useAutoplayAllowed';

const POSTER = '/videos/sufiyana-origins-poster.jpg';

/**
 * The About page's ambient film, encoded like the hero film: 720-tall H.264 and
 * WebM for wide screens, a 360-wide pair for phones, the poster as first paint
 * and playback started programmatically only when the connection and the
 * visitor's motion preference allow it.
 */
export default function AboutAmbience({ className, videoClassName, veilClassName, grainClassName }) {
  const videoRef = useRef(null);
  useAutoplayVideo(videoRef);

  return (
    <div className={className} aria-hidden="true">
      <video
        ref={videoRef}
        className={videoClassName}
        loop
        muted
        playsInline
        preload="none"
        poster={POSTER}
      >
        <source src="/videos/origins-360.webm" type="video/webm" media="(max-width: 768px)" />
        <source src="/videos/origins-360.mp4" type="video/mp4" media="(max-width: 768px)" />
        <source src="/videos/origins-720.webm" type="video/webm" />
        <source src="/videos/origins-720.mp4" type="video/mp4" />
      </video>
      <div className={veilClassName} />
      <div className={grainClassName} />
    </div>
  );
}
