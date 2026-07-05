import { useLocation } from 'wouter';
import styles from './Home.module.css';

export default function Home() {
  const [, navigate] = useLocation();

  return (
    <section className={styles.section}>
      <img src="/homeBg.png" alt="background" className={styles.bg} />

      <div className={styles.overlay} />

      <div className={styles.container}>
        <div className={styles.content}>
          <h1 className={styles.heading}>
            Home Made Creation
            <br />
            of Pakistani Artisan
          </h1>
          <p className={styles.tagline}>
            Thoughtfully handcrafted by Pakistani artisans, blending tradition with timeless
            elegance
          </p>
          <div className={styles.buttons}>
            <button className={styles.btnPrimary} onClick={() => navigate('/shop')}>
              Shop Now
            </button>
            <button
              className={styles.btnSecondary}
              onClick={() =>
                document.getElementById('collections')?.scrollIntoView({ behavior: 'smooth' })
              }
            >
              Explore Collection
            </button>
          </div>
        </div>

        <div className={styles.modelWrap}>
          <img src="/models.png" alt="model" className={styles.model} />
        </div>
      </div>
    </section>
  );
}
