import { useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import { MENU, SALE_TAG_TEXT, TYPE_LINKS } from '@/lib/site';
import BarLogo from './BarLogo';
import PhotoLink from './PhotoLink';
import { BagIcon, CloseIcon } from './icons';
import { useMenuCollections } from './useMenuCollections';
import bar from './Header.module.css';
import styles from './PhoneMenu.module.css';

const LAST_LINKS = [MENU.shopAll, MENU.story, MENU.questions, MENU.contact];

/**
 * The full-screen menu behind the bar's Menu button. It is mounted only while open, which is
 * what keeps its photos from loading before then.
 *
 * A modal dialog gives Escape, the phone's Back gesture, focus kept inside and focus returned
 * to Menu, each of which ends in `onClose`.
 */
export default function PhoneMenu({ onClose, onOpenBag }) {
  const dialogRef = useRef(null);
  const { collections, photos, settled } = useMenuCollections(true);
  const art = { photos, settled };

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    // React runs this twice in development, and some browsers refuse a second showModal.
    if (!dialog.open) dialog.showModal();
    // Left alone, the browser focuses Close and may draw a focus ring on it after a tap.
    dialog.focus();
  }, []);

  const closeOnLink = (event) => {
    if (event.target.closest('a')) onClose();
  };

  const closeByButton = (event) => {
    dialogRef.current.close();
    // Closing puts focus back on Menu, and Safari draws a focus ring there even after a tap.
    // A key press has no click count and keeps its ring.
    if (event.detail > 0) {
      const menuButton = document.activeElement;
      menuButton.blur();
      menuButton.focus({ preventScroll: true, focusVisible: false });
    }
  };

  const openBag = () => {
    dialogRef.current.close();
    onOpenBag();
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.menu}
      aria-label="Menu"
      tabIndex={-1}
      onClose={onClose}
      onClick={closeOnLink}
    >
      <div className={`${bar.bar} ${styles.bar}`}>
        <button type="button" className={bar.menuButton} onClick={closeByButton}>
          <CloseIcon />
          Close
        </button>
        <BarLogo />
        <button type="button" aria-label="Open bag" className={bar.bagButton} onClick={openBag}>
          <BagIcon />
        </button>
      </div>

      <nav className={styles.links} aria-label="Main">
        <PhotoLink link={MENU.newIn} {...art} sizes="100vw" className={styles.newIn} />

        <h2 className={styles.heading}>Clothes</h2>
        <div className={styles.types}>
          {TYPE_LINKS.map((link) => (
            <PhotoLink key={link.href} link={link} {...art} sizes="50vw" className={styles.type} />
          ))}
        </div>

        <h2 className={styles.heading}>{MENU.collections.label}</h2>
        <ul className={styles.collections}>
          {collections.map((link) => (
            <li key={link.href}>
              <Link href={link.href} prefetch={false}>
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <PhotoLink link={MENU.sale} {...art} sizes="100vw" className={styles.sale}>
          <span className={styles.saleTag}>{SALE_TAG_TEXT}</span>
        </PhotoLink>

        <ul className={styles.lastLinks}>
          {LAST_LINKS.map((link) => (
            <li key={link.href}>
              <Link href={link.href} prefetch={false}>
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </dialog>
  );
}
