import Image from 'next/image';
import Link from 'next/link';
import { CONTACT_CITY, CONTACT_EMAIL, CONTACT_PHONE, NAV_LINKS, SOCIAL_LINKS } from '@/lib/site';
import styles from './Footer.module.css';

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        <div className={styles.brand}>
          <Image
            src="/logo-transparent.png"
            alt="Sufiyana Threads logo"
            width={180}
            height={51}
            className={styles.brandLogo}
          />
          <p className={styles.tagline}>
            Thoughtfully handcrafted by Pakistani artisans, blending tradition with timeless
            elegance.
          </p>
        </div>

        <div>
          <h4 className={styles.colHeading}>Karachi</h4>
          <ul className={styles.list}>
            <li>{CONTACT_EMAIL}</li>
            <li>{CONTACT_PHONE}</li>
            <li>{CONTACT_CITY}</li>
          </ul>
        </div>

        <div>
          <h4 className={styles.colHeading}>Menu</h4>
          <ul className={styles.list}>
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={styles.link} prefetch={false}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className={styles.colHeading}>Follow Us</h4>
          <ul className={styles.list}>
            {SOCIAL_LINKS.map((social) => (
              <li key={social.href}>
                <a
                  href={social.href}
                  className={styles.link}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {social.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className={styles.bottomBar}>
        <p className={styles.copyright}>
          © {new Date().getFullYear()} Sufiyana Threads. All rights reserved.
        </p>
        <div className={styles.legalLinks} />
      </div>
    </footer>
  );
}
