import Link from 'next/link';
import styles from './not-found.module.css';

export const metadata = {
  title: 'Page Not Found',
  description: 'The page you are looking for does not exist.',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className={styles.page}>
      <p className={styles.eyebrow}>Sufiyana Threads</p>
      <h1 className={styles.heading}>Page not found</h1>
      <p className={styles.copy}>
        The page you were looking for is no longer here. The collections are still open.
      </p>
      <div className={styles.actions}>
        <Link href="/shop" className={styles.primary}>
          Browse the shop
        </Link>
        <Link href="/" className={styles.secondary}>
          Back home
        </Link>
      </div>
    </main>
  );
}
