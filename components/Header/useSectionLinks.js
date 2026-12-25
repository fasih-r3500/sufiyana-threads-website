'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/** Settles once every stylesheet now in the document has arrived. */
function stylesArrived() {
  const late = [...document.querySelectorAll('link[rel="stylesheet"]')].filter((link) => !link.sheet);
  return Promise.all(
    late.map((link) => new Promise((resolve) => link.addEventListener('load', resolve, { once: true }))),
  );
}

const scrollToSection = (id) => document.getElementById(id)?.scrollIntoView();

/**
 * Takes a link to a section all the way there. Next does not scroll when just the query changes
 * (the Shop page's filters) or when the same link is pressed again. Into another page it can
 * scroll before that page's styles have arrived, and the section then moves from under the
 * screen. One listener serves the bar, the menus and the footer.
 */
export function useSectionLinks() {
  const pathname = usePathname();
  const arriving = useRef(null);

  useEffect(() => {
    const follow = (event) => {
      const anchor = event.target.closest?.('a[href]');
      if (!anchor) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const id = anchor.origin === window.location.origin ? anchor.hash.slice(1) : '';
      const samePage = anchor.pathname === window.location.pathname;
      arriving.current = id && !samePage ? { pathname: anchor.pathname, id } : null;
      // Two frames: the menu that held the link has closed and freed the page by then.
      if (id && samePage) requestAnimationFrame(() => requestAnimationFrame(() => scrollToSection(id)));
    };
    document.addEventListener('click', follow, true);
    return () => document.removeEventListener('click', follow, true);
  }, []);

  useEffect(() => {
    const wanted = arriving.current;
    arriving.current = null;
    if (wanted?.pathname === pathname) stylesArrived().then(() => scrollToSection(wanted.id));
  }, [pathname]);
}
