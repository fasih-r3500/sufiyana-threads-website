'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Progressive loading for a horizontal product rail: render the first
 * `initial` cards, then add one `batch` whenever the reader scrolls close to
 * the end, until `total` is reached. The server sends the pool; each newly
 * added ProductCard mounts then, so its image stays lazy until that moment.
 */
export default function useProgressiveRail({ total = 0, initial = 4, batch = 4 }) {
  const [visible, setVisible] = useState(() => Math.min(initial, total));
  const railRef = useRef(null);
  const frameRef = useRef(0);

  const onScroll = useCallback(
    (event) => {
      if (frameRef.current) return;
      const node = event.currentTarget;
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = 0;
        const remaining = node.scrollWidth - node.scrollLeft - node.clientWidth;
        if (remaining > 240) return;
        setVisible((current) => (current >= total ? current : Math.min(current + batch, total)));
      });
    },
    [batch, total],
  );

  useEffect(
    () => () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  return { railRef, visible, onScroll, hasMore: visible < total };
}
