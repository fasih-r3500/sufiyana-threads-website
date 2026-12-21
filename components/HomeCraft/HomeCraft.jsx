import Link from 'next/link';
import CraftSteps from '@/components/CraftSteps/CraftSteps';
import HomeFilm from './HomeFilm';
import styles from './HomeCraft.module.css';

/**
 * Maison "How each piece is made" band: three making steps on a gold line,
 * then the framed hand embroidery film beside the story from the About page.
 * The film follows the existing useDeferredVideo rule: it plays on desktop,
 * and phones, slow connections and reduced motion get a play control.
 */
export default function HomeCraft() {
  return (
    <section className={styles.band} aria-labelledby="craft-heading">
      <div className={styles.inner}>
        <h2 id="craft-heading" className={styles.heading}>
          How each piece is made
        </h2>

        <CraftSteps />

        <div className={styles.story}>
          <HomeFilm />
          <div className={styles.storyCopy}>
            <h3 className={styles.storyHeading}>The hands behind every thread</h3>
            <p className={styles.paragraph}>
              Sufiyana began when a young widow in iddat (mourning) in Muzaffargarh asked for
              work, not charity, and every piece is still embroidered by hand by women working
              from home.
            </p>
            <p className={styles.urdu}>
              &ldquo;Mujhe khairaat nahi chahiye. Mujhe kaam chahiye.&rdquo;
            </p>
            <p className={styles.english}>I do not want charity. I want work.</p>
            <Link href="/about" className={styles.storyLink} prefetch={false}>
              Read our story
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
