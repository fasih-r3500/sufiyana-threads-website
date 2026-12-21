'use client';

import styles from './ProductBrowser.module.css';

/** The four filter groups, shared by the desktop column and the phone sheet. */
export default function FilterGroups({ groups, filters, counts, onToggle }) {
  return groups.map((group) => (
    <div key={group.id} className={styles.group}>
      <h3 className={styles.groupTitle}>{group.label}</h3>
      {group.options.map((option) => {
        const selected = (filters?.[group.id] ?? []).includes(option.id);
        const count = counts?.[group.id]?.[option.id] ?? 0;
        // A ticked option stays clickable even at zero so it can be unticked.
        const disabled = count === 0 && !selected;
        return (
          <button
            key={option.id}
            type="button"
            className={`${styles.option} ${selected ? styles.optionOn : ''} ${disabled ? styles.optionZero : ''}`}
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => onToggle(group.id, option.id)}
          >
            <span className={styles.box} aria-hidden="true" />
            <span className={styles.optionLabel}>{option.label}</span>
            <span className={styles.optionCount}>{count}</span>
          </button>
        );
      })}
    </div>
  ));
}
