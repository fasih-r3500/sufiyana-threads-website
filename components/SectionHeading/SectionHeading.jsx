import Reveal from '@/components/Reveal/Reveal';
import styles from './SectionHeading.module.css';

/**
 * Shared eyebrow + heading pair. `variant="collection"` switches to the Manrope
 * heading used above the shop's Collections and All Products blocks.
 */
export default function SectionHeading({
  eyebrow,
  heading,
  marginBottom = '3rem',
  variant,
}) {
  const isCollectionHeading = variant === 'collection';

  return (
    <div style={{ marginBottom }}>
      <Reveal>
        <span className={`${styles.eyebrow} ${isCollectionHeading ? styles.collectionEyebrow : ''}`}>
          {eyebrow}
        </span>
        <h2 className={`${styles.heading} ${isCollectionHeading ? styles.collectionHeading : ''}`}>
          {heading}
        </h2>
      </Reveal>
    </div>
  );
}
