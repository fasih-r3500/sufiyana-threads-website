import { Link } from 'wouter';
import styles from './Footer.module.css';

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        <div className={styles.brand}>
          <h2 className={styles.tagline}>
            Hand crafted
            <br />
            by Pakistani
            <br />
            Artisans
          </h2>
        </div>

        <div className={styles.column}>
          <h4 className={styles.colHeading}>Karachi</h4>
          <ul className={styles.list}>
            <li>info@sufiyanathreads.com</li>
            <li>+92 336 8047674</li>
            <li>Clifton, Karachi</li>
          </ul>
        </div>

        <div className={styles.column}>
          <h4 className={styles.colHeading}>Menu</h4>
          <ul className={styles.list}>
            <li>
              <Link href="/" className={styles.link}>
                Home
              </Link>
            </li>
            <li>
              <Link href="/shop" className={styles.link}>
                Shop
              </Link>
            </li>
            <li>
              <Link href="/contact" className={styles.link}>
                Contact Us
              </Link>
            </li>
          </ul>
        </div>

        <div className={styles.column}>
          <h4 className={styles.colHeading}>Follow Us</h4>
          <ul className={styles.list}>
            <li>
              <a href="https://www.instagram.com/sufiyanathreads/" className={styles.link}>
                Instagram
              </a>
            </li>
            <li>
              <a
                href="https://www.facebook.com/people/Sufiyana-Threads/61585801809457/"
                className={styles.link}
              >
                Facebook
              </a>
            </li>
            <li>
              <a href="https://www.tiktok.com/@sufiyanathreads" className={styles.link}>
                Tiktok
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
