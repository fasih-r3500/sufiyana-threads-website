import Link from 'next/link';
import HomeFilm from './HomeFilm';
import styles from './HomeCraft.module.css';

const STEPS = [
  {
    id: 'fabric',
    title: 'Curated fabrics from all over Pakistan',
    copy: 'Every piece starts with fabric chosen from trusted mills across Pakistan.',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 8h18v16H5z" />
        <path d="M23 8c2.5 0 4 1.6 4 4v14H9c-2.4 0-4-1-4-2" />
        <path d="M9 12h10M9 16h10M9 20h6" />
      </svg>
    ),
  },
  {
    id: 'embroidered',
    title: 'Embroidered by hand',
    copy: 'Women artisans stitch each motif by hand, in their own homes.',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
        <circle cx="15" cy="17" r="10" />
        <circle cx="15" cy="17" r="7.6" />
        <path d="M15 4.5V3M13.4 3h3.2" />
        <path d="M11 18c1.5-3 3-3 4 0s2.5 3 4 0" />
      </svg>
    ),
  },
  {
    id: 'delivered',
    title: 'Delivered across Pakistan, UK, USA, Canada, Qatar, UAE and more...',
    copy: 'Shipping by trusted couriers, with cash on delivery in Karachi.',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden="true">
        <path d="m16 4 11 5v14l-11 5-11-5V9z" />
        <path d="m5 9 11 5 11-5M16 14v14" />
      </svg>
    ),
  },
];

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

        <div className={styles.steps}>
          {STEPS.map((step) => (
            <div key={step.id} className={styles.step}>
              <span className={styles.stepIcon}>{step.icon}</span>
              <h3 className={styles.stepTitle}>{step.title}</h3>
              <p className={styles.stepCopy}>{step.copy}</p>
            </div>
          ))}
        </div>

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
