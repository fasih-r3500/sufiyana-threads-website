import { getPreviewState } from '@/lib/site-images-request';
import styles from './SitePreviewBar.module.css';

// Phones show only the first half, so the bar leaves the previewed photo uncovered.
const MESSAGES = {
  showing: ['Private preview', ': shoppers do not see this'],
  ended: ['Preview ended', ': this is what shoppers see'],
};

/** Tells staff they are in a private preview and lets them leave it. Shoppers never get it. */
export default async function SitePreviewBar() {
  const state = await getPreviewState();
  if (!state) return null;
  const [title, detail] = MESSAGES[state];

  return (
    <aside className={styles.bar} role="status" data-site-preview={state}>
      <span>
        {title}
        <span className={styles.detail}>{detail}</span>
      </span>
      <form action="/api/site-images/preview" method="post">
        <button type="submit" className={styles.leave}>
          Leave
        </button>
      </form>
    </aside>
  );
}
