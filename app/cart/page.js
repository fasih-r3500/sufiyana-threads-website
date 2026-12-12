import Link from 'next/link';
import styles from './Cart.module.css';

export const metadata = {
  title: 'Basket',
  robots: { index: false, follow: false },
};

/**
 * Placeholder for the basket route the header links to. Cart, checkout and
 * payments are out of scope for this port; the page exists so the header never
 * lands on a 404.
 */
export default function CartPage() {
  return (
    <main className={styles.page}>
      <p className={styles.eyebrow}>Sufiyana Threads</p>
      <h1 className={styles.heading}>Your basket</h1>
      <p className={styles.copy}>
        The basket opens with the shopping work. Until then, every piece is available to browse and
        to ask about on WhatsApp.
      </p>
      <Link href="/shop" className={styles.link}>
        Browse the shop
      </Link>
    </main>
  );
}
