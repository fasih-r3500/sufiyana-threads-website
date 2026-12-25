'use client';

import { useEffect, useState } from 'react';
import { MENU } from '@/lib/site';

/** After this long the built-in list stays, so its pictures can show instead of empty frames. */
const WAIT_MS = 4000;

let answer = null;

async function readCollections() {
  try {
    // Browsers too old for a timed signal wait with the built-in names on show.
    const response = await fetch('/api/collections', { signal: AbortSignal.timeout?.(WAIT_MS) });
    const { collections } = await response.json();
    return collections.length > 0 ? collections : MENU.collections.builtIn;
  } catch {
    return MENU.collections.builtIn;
  }
}

/**
 * The shop's collections as links, asked for once per page load and not before `wanted`.
 * `settled` turns true when the list will not change again: photos wait for it, because the
 * built-in list and the shop can name different files for one collection.
 */
export function useMenuCollections(wanted) {
  const [collections, setCollections] = useState(null);

  useEffect(() => {
    if (!wanted) return undefined;
    let mounted = true;
    answer ??= readCollections();
    answer.then((list) => {
      if (mounted) setCollections(list);
    });
    return () => {
      mounted = false;
    };
  }, [wanted]);

  return {
    collections: collections ?? MENU.collections.builtIn,
    settled: collections !== null,
  };
}
