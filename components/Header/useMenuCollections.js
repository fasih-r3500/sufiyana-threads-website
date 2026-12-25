'use client';

import { useEffect, useState } from 'react';
import { MENU } from '@/lib/site';

/** After this long the built-in list stays, so its pictures can show instead of empty frames. */
const WAIT_MS = 4000;

const BUILT_IN = { collections: MENU.collections.builtIn, photos: {} };

let answer = null;

async function readMenu() {
  try {
    // Browsers too old for a timed signal wait with the built-in names on show.
    const response = await fetch('/api/collections', { signal: AbortSignal.timeout?.(WAIT_MS) });
    const { collections, photos } = await response.json();
    return { collections: collections.length > 0 ? collections : BUILT_IN.collections, photos };
  } catch {
    return BUILT_IN;
  }
}

/**
 * The shop's collections as links and the menu photos staff have published, asked for once per
 * page load and not before `wanted`. `settled` turns true when neither will change again:
 * photos wait for it, because the website's own file and the shop's can differ.
 */
export function useMenuCollections(wanted) {
  const [menu, setMenu] = useState(null);

  useEffect(() => {
    if (!wanted) return undefined;
    let mounted = true;
    answer ??= readMenu();
    answer.then((read) => {
      if (mounted) setMenu(read);
    });
    return () => {
      mounted = false;
    };
  }, [wanted]);

  return { ...(menu ?? BUILT_IN), settled: menu !== null };
}
