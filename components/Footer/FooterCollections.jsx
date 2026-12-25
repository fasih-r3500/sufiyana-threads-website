'use client';

import { useEffect, useRef, useState } from 'react';
import { useMenuCollections } from '@/components/Header/useMenuCollections';
import FooterLinks from './FooterLinks';

/** The Collections column. It asks the shop for its list only when the footer is near. */
export default function FooterCollections() {
  const markerRef = useRef(null);
  const [near, setNear] = useState(false);
  const { collections } = useMenuCollections(near);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
      },
      { rootMargin: '600px' },
    );
    observer.observe(markerRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={markerRef}>
      <FooterLinks links={collections} />
    </div>
  );
}
