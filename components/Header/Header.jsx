'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { MENU } from '@/lib/site';
import CartDrawer from '@/components/CartDrawer/CartDrawer';
import BarLogo from './BarLogo';
import { CollectionsPanel, SuitsPanel } from './BarPanels';
import PhoneMenu from './PhoneMenu';
import { BagIcon, ChevronIcon, MenuIcon } from './icons';
import { useSectionLinks } from './useSectionLinks';
import styles from './Header.module.css';

/** The same width as in Header.module.css, where the words take over from the Menu button. */
const WORDS_FIT = '(min-width: 1024px)';
const BAR_HEIGHT = 64;

const BarLink = ({ link }) => (
  <Link href={link.href} className={styles.word} prefetch={false}>
    {link.label}
  </Link>
);

/** A bar word that opens a panel. The panel follows its button, so Tab goes straight into it. */
function PanelWord({ label, Panel, open, onToggle, onLeave }) {
  const panelId = `bar-${label.toLowerCase()}`;

  const closeWhenFocusLeaves = (event) => {
    const next = event.relatedTarget;
    if (open && next && !event.currentTarget.contains(next)) onLeave();
  };

  return (
    <div className={styles.panelWord} onBlur={closeWhenFocusLeaves}>
      <button
        type="button"
        className={`${styles.word} ${open ? styles.wordOpen : ''}`}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={onToggle}
      >
        <span>{label}</span>
        <ChevronIcon />
      </button>
      {open ? <Panel id={panelId} /> : null}
    </div>
  );
}

export default function Header() {
  // One of 'menu', 'suits', 'collections' or null, so two can never be open together.
  const [open, setOpen] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [pastPhoto, setPastPhoto] = useState(false);
  const headerRef = useRef(null);
  const panelOpen = open === 'suits' || open === 'collections';
  useSectionLinks();

  useEffect(() => {
    const handleScroll = () => {
      const top = window.scrollY;
      setScrolled(top > 10);
      // Once back, the bar stays while the shopper scrolls up over the photo, and turns
      // see-through where it can do so without moving.
      setPastPhoto((past) => top >= window.innerHeight - BAR_HEIGHT || (past && top > 0));
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    // Nothing to do while closed: clearing the lock here would free the page behind the bag.
    if (!open) return undefined;
    const root = document.documentElement;
    // Keeps the scrollbar's space, where it has any, so the page does not shift sideways.
    if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = 'stable';
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      root.style.scrollbarGutter = '';
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(null);
    const wordsFit = window.matchMedia(WORDS_FIT);
    window.addEventListener('popstate', close);
    wordsFit.addEventListener('change', close);
    return () => {
      window.removeEventListener('popstate', close);
      wordsFit.removeEventListener('change', close);
    };
  }, [open]);

  useEffect(() => {
    if (!panelOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      headerRef.current.querySelector('[aria-expanded="true"]')?.focus();
      setOpen(null);
    };
    const closeOutside = (event) => {
      if (!headerRef.current.contains(event.target)) setOpen(null);
    };
    document.addEventListener('keydown', closeOnEscape);
    document.addEventListener('pointerdown', closeOutside);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('pointerdown', closeOutside);
    };
  }, [panelOpen]);

  const openCart = useCallback(() => {
    setOpen(null);
    setCartOpen(true);
  }, []);

  // "Add to bag" opens the drawer on desktop and mobile alike.
  useEffect(() => {
    window.addEventListener('cart:open', openCart);
    return () => window.removeEventListener('cart:open', openCart);
  }, [openCart]);

  const closeOnLink = (event) => {
    if (event.target.closest('a')) setOpen(null);
  };

  const panelWord = (name, Panel) => (
    <PanelWord
      label={MENU[name].label}
      Panel={Panel}
      open={open === name}
      onToggle={() => setOpen(open === name ? null : name)}
      onLeave={() => setOpen(null)}
    />
  );

  const state = [
    scrolled && styles.scrolled,
    pastPhoto && styles.pastPhoto,
    (pastPhoto || panelOpen) && styles.paper,
  ];

  return (
    <>
      <header
        ref={headerRef}
        className={[styles.header, ...state].filter(Boolean).join(' ')}
        onClick={closeOnLink}
      >
        <nav className={styles.bar} aria-label="Main">
          <button
            type="button"
            className={`${styles.menuButton} ${styles.phoneOnly}`}
            aria-haspopup="dialog"
            aria-expanded={open === 'menu'}
            onClick={() => setOpen('menu')}
          >
            <MenuIcon />
            Menu
          </button>

          <div className={styles.words}>
            <BarLink link={MENU.newIn} />
            {panelWord('suits', SuitsPanel)}
            <BarLink link={MENU.hijabs} />
            <BarLink link={MENU.kurtis} />
            {panelWord('collections', CollectionsPanel)}
            <BarLink link={MENU.sale} />
          </div>

          <BarLogo />

          <div className={styles.right}>
            <div className={`${styles.words} ${styles.wordsRight}`}>
              <BarLink link={MENU.story} />
              <BarLink link={MENU.contact} />
            </div>
            <button
              type="button"
              aria-label="Open bag"
              className={styles.bagButton}
              onClick={openCart}
            >
              <BagIcon />
            </button>
          </div>
        </nav>
      </header>

      {open === 'menu' ? <PhoneMenu onClose={() => setOpen(null)} onOpenBag={openCart} /> : null}

      <div className={styles.spacer} />

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
}
