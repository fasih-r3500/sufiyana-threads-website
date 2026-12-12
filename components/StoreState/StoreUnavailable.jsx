'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import styles from './StoreState.module.css';

/**
 * Shown when the store API could not be reached after its retry. It keeps the
 * page a friendly retry surface rather than an error page, and quietly asks for
 * a fresh render while the visitor reads it.
 */
export default function StoreUnavailable() {
  const router = useRouter();

  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), 15000);
    return () => window.clearInterval(timer);
  }, [router]);

  return (
    <div className={styles.wrap} role="status" aria-live="polite">
      <p className={styles.eyebrow}>One moment</p>
      <p className={styles.message}>
        We are reconnecting to the collection. This can take a few seconds after a quiet spell —
        the page will fill in on its own.
      </p>
      <button type="button" className={styles.retry} onClick={() => router.refresh()}>
        Try again
      </button>
    </div>
  );
}
