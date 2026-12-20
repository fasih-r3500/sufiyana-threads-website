'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { NAV_LINKS } from '@/lib/site';
import CartDrawer from '@/components/CartDrawer/CartDrawer';
import styles from './Header.module.css';

const CartIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="20"
    height="20"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={1.8}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z"
    />
  </svg>
);

const HamburgerIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="20"
    height="20"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={1.8}
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
  </svg>
);

const CloseIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="20"
    height="20"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={1.8}
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
  </svg>
);

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  // "Add to bag" opens the drawer on desktop and mobile alike.
  useEffect(() => {
    const openCart = () => setCartOpen(true);
    window.addEventListener('cart:open', openCart);
    return () => window.removeEventListener('cart:open', openCart);
  }, []);

  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <header
        className={`${styles.header} ${scrolled ? styles.scrolled : ''}`}
      >
        <nav className={styles.nav}>
          <div className={styles.desktopLinks}>
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className={styles.navLink} prefetch={false}>
                {link.label}
                <span className={styles.underline} />
              </Link>
            ))}
          </div>

          <div className={styles.logoWrap}>
            <Link href="/" onClick={closeMenu} className={styles.logoLink} prefetch={false}>
              <span className={styles.logoDefault}>
                <Image src="/logo.png" alt="Sufiyana Threads" width={180} height={50} />
              </span>
              <span className={styles.logoHome}>
                <Image
                  src="/logo-transparent.png"
                  alt="Sufiyana Threads"
                  width={180}
                  height={50}
                />
              </span>
            </Link>
          </div>

          <div className={styles.rightIcons}>
            <button
              type="button"
              aria-label="Open bag"
              className={styles.iconBtn}
              onClick={() => setCartOpen(true)}
            >
              <CartIcon />
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
              className={`${styles.iconBtn} ${styles.mobileOnly}`}
            >
              {menuOpen ? <CloseIcon /> : <HamburgerIcon />}
            </button>
          </div>
        </nav>
      </header>

      <div
        onClick={closeMenu}
        className={`${styles.backdrop} ${menuOpen ? styles.backdropVisible : ''}`}
        aria-hidden="true"
      />

      <aside className={`${styles.drawer} ${menuOpen ? styles.drawerOpen : ''}`}>
        <div className={styles.drawerHeader}>
          <Link href="/" onClick={closeMenu} className={styles.logoLink} prefetch={false}>
            <Image src="/logo.png" alt="Sufiyana Threads" width={100} height={34} />
          </Link>
          <button type="button" onClick={closeMenu} aria-label="Close menu" className={styles.iconBtn}>
            <CloseIcon />
          </button>
        </div>

        <nav className={styles.drawerNav}>
          {NAV_LINKS.map((link, i) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={closeMenu}
              className={`${styles.drawerLink} ${menuOpen ? styles.drawerLinkVisible : ''}`}
              prefetch={false}
              style={{ transitionDelay: menuOpen ? `${i * 50}ms` : '0ms' }}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className={styles.drawerFooter}>
          <p>© 2026 Sufiyana Threads</p>
        </div>
      </aside>

      <div className={styles.spacer} />

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
}
