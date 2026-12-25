'use client';

import { useEffect } from 'react';

/**
 * Takes a link to a section of the page already open to that section. Next scrolls when the page
 * or only the hash changes, not when just the query does (the Shop page's filters) and not when
 * the same link is pressed again. One listener serves the bar, the menus and the footer.
 */
export function useSectionLinks() {
  useEffect(() => {
    const scroll = (event) => {
      const anchor = event.target.closest?.('a[href*="#"]');
      if (!anchor || anchor.pathname !== window.location.pathname) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const id = anchor.hash.slice(1);
      // Two frames: the menu that held the link has closed and freed the page by then.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView()),
      );
    };
    document.addEventListener('click', scroll, true);
    return () => document.removeEventListener('click', scroll, true);
  }, []);
}
