'use client';

import useDeferredVideo from '@/components/Motion/useDeferredVideo';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import { phoneCropProps } from '@/lib/media';

const POSTER = '/videos/sufiyana-origins-poster.jpg';

const ORIGINS_SOURCES = [
  { src: '/videos/origins-360.webm', type: 'video/webm', media: 'mobile' },
  { src: '/videos/origins-360.mp4', type: 'video/mp4', media: 'mobile' },
  { src: '/videos/origins-720.webm', type: 'video/webm', media: 'desktop' },
  { src: '/videos/origins-720.mp4', type: 'video/mp4', media: 'desktop' },
];

/**
 * The About page's ambient film: one source chosen from the viewport and
 * codec support, the poster first and an accessible play control on phones,
 * slow connections and reduced motion. A fast desktop starts the film after
 * load plus idle, or on the first interaction.
 *
 * `photo` is the picture staff published. It takes the poster's place in the
 * same box behind the film, because a poster can neither have a phone crop nor
 * use the ready-made sizes.
 */
export default function AboutAmbience({
  photo,
  className,
  videoClassName,
  veilClassName,
  grainClassName,
  controlClassName,
}) {
  const { videoRef, src, mode, playing, toggle, onPlay, onPause } = useDeferredVideo({
    candidates: ORIGINS_SOURCES,
  });

  return (
    <>
      <div
        className={className}
        aria-hidden={photo?.alt ? undefined : 'true'}
        data-site-photo={photo ? '' : undefined}
      >
        {photo ? (
          <ResponsiveImage
            src={photo.wideSrc}
            {...phoneCropProps({ src: photo.wideSrc, phoneSrc: photo.phoneSrc }, 900)}
            alt={photo.alt}
            sizes="(max-width: 900px) 100vw, 62vw"
            className={videoClassName}
            preload
            fetchPriority="high"
          />
        ) : null}
        <video
          aria-hidden="true"
          ref={videoRef}
          className={videoClassName}
          src={src ?? undefined}
          onPlay={onPlay}
          onPause={onPause}
          loop
          muted
          playsInline
          preload="none"
          poster={photo ? undefined : POSTER}
        />
        <div className={veilClassName} />
        <div className={grainClassName} />
      </div>
      {mode === 'manual' ? (
        <button
          type="button"
          className={controlClassName}
          aria-label={playing ? 'Pause ambience film' : 'Play ambience film'}
          title={playing ? 'Pause ambience film' : 'Play ambience film'}
          onClick={toggle}
          data-testid="button-about-film-toggle"
        >
          {playing ? 'Pause film' : 'Play film'}
        </button>
      ) : null}
    </>
  );
}
