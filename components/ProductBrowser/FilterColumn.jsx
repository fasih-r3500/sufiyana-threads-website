'use client';

import FilterGroups from './FilterGroups';
import styles from './ProductBrowser.module.css';

/** Desktop filter column: 232 px wide and sticky beside the piece grid. */
export default function FilterColumn(props) {
  return (
    <aside className={styles.sidebar} aria-label="Filters">
      <FilterGroups {...props} />
    </aside>
  );
}
