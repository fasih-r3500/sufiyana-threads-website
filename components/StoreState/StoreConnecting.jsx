import styles from './StoreState.module.css';

/**
 * Shown while the read-only store API is answering. The backend sleeps when
 * idle, so the first request after a quiet spell can take a while — this keeps
 * that wait inside the page instead of an error screen.
 */
export default function StoreConnecting({ message = 'Loading the collection…' }) {
  return (
    <div className={styles.wrap} role="status" aria-live="polite">
      <p className={styles.eyebrow}>Sufiyana Threads</p>
      <p className={styles.message}>{message}</p>
      <div className={styles.spinner} aria-hidden="true" />
    </div>
  );
}
