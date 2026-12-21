import Link from 'next/link';
import CraftSteps from '@/components/CraftSteps/CraftSteps';
import styles from './CollectionCraft.module.css';

/**
 * The collection page's short How each piece is made band: the home page's three
 * steps (shared component) without the film and founder story, then a link to About.
 */
export default function CollectionCraft() {
  return (
    <section className={styles.band} aria-labelledby="craft-heading">
      <div className={styles.inner}>
        <h2 id="craft-heading" className={styles.heading}>
          How each piece is made
        </h2>
        <CraftSteps />
        <div className={styles.linkWrap}>
          <Link href="/about" className={styles.link} prefetch={false}>
            Read our story
          </Link>
        </div>
      </div>
    </section>
  );
}
