import Image from 'next/image';
import TrackedContactLink from '@/components/MetaPixel/TrackedContactLink';
import {
  CONTACT_CITY,
  CONTACT_EMAIL,
  CONTACT_PHONE,
  MENU,
  SITE_NAME,
  SOCIAL_LINKS,
  TYPE_LINKS,
} from '@/lib/site';
import { whatsappEnabled, whatsappUrl } from '@/lib/whatsapp';
import FooterCollections from './FooterCollections';
import FooterLinks from './FooterLinks';
import styles from './Footer.module.css';

const HELP_LINKS = [
  { label: MENU.questions.footerLabel, href: MENU.questions.href },
  MENU.contact,
];

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.hem} aria-hidden="true" />
      <div className={styles.container}>
        <nav className={styles.columns} aria-label="Footer">
          <div>
            <h2 className={styles.heading}>Shop</h2>
            <FooterLinks links={[MENU.newIn, ...TYPE_LINKS, MENU.sale]} />
          </div>

          <div>
            <h2 className={styles.heading}>{MENU.collections.label}</h2>
            <FooterCollections />
          </div>

          <div>
            <h2 className={styles.heading}>Sufiyana</h2>
            <FooterLinks links={[MENU.story]}>
              {SOCIAL_LINKS.map((social) => (
                <li key={social.href}>
                  <a href={social.href} target="_blank" rel="noopener noreferrer">
                    {social.label}
                  </a>
                </li>
              ))}
              <li>{CONTACT_CITY}</li>
            </FooterLinks>
          </div>

          <div>
            <h2 className={styles.heading}>Help</h2>
            <FooterLinks links={HELP_LINKS}>
              {whatsappEnabled ? (
                <li>
                  <TrackedContactLink
                    placement="footer_whatsapp"
                    href={whatsappUrl('Hello Sufiyana Threads! I have a question.')}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp
                  </TrackedContactLink>
                </li>
              ) : null}
            </FooterLinks>
          </div>
        </nav>

        <div className={styles.end}>
          <Image
            src="/logo-transparent.png"
            alt={SITE_NAME}
            width={180}
            height={51}
            className={styles.logo}
          />
          <div className={styles.contacts}>
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            <a href={`tel:${CONTACT_PHONE.replaceAll(' ', '')}`}>{CONTACT_PHONE}</a>
          </div>
        </div>

        <p className={styles.copyright}>
          © {new Date().getFullYear()} {SITE_NAME}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
