import Reveal from '@/components/Reveal/Reveal';
import SectionHeading from '@/components/SectionHeading/SectionHeading';
import {
  CONTACT_CITY,
  CONTACT_EMAIL,
  CONTACT_PHONE,
  SITE_NAME,
  SOCIAL_LINKS,
  TWITTER_CARD,
} from '@/lib/site';
import { getSharePicture } from '@/lib/site-images-request';
import ContactForm from './ContactForm';
import styles from './Contact.module.css';

// Only the link-sharing picture changes here without a deploy.
export const revalidate = 60;

export async function generateMetadata() {
  const picture = await getSharePicture();

  return {
    title: 'Contact Us',
    description:
      'Get in touch with Sufiyana Threads for questions about orders, products, or collaborations.',
    alternates: { canonical: '/contact' },
    openGraph: {
      title: `Contact Us | ${SITE_NAME}`,
      description:
        'Get in touch with Sufiyana Threads for questions about orders, products, or collaborations.',
      url: '/contact',
      images: [picture],
    },
    twitter: { ...TWITTER_CARD, images: [picture] },
  };
}

export default function ContactPage() {
  return (
    <div className={styles.page}>
      <SectionHeading eyebrow="Get In Touch" heading="Contact Us" marginBottom="3.5rem" />

      <div className={styles.grid}>
        <Reveal>
          <div className={styles.infoCard}>
            <div>
              <h3 className={styles.infoHeading}>Karachi</h3>
              <ul className={styles.infoList}>
                <li>{CONTACT_EMAIL}</li>
                <li>{CONTACT_PHONE}</li>
                <li>{CONTACT_CITY}</li>
              </ul>
            </div>

            <div>
              <h3 className={styles.infoHeading}>Follow Us</h3>
              <div className={styles.socialLinks}>
                {SOCIAL_LINKS.map((social) => (
                  <a
                    key={social.href}
                    href={social.href}
                    className={styles.socialLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {social.label}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal delay={100}>
          <ContactForm />
        </Reveal>
      </div>
    </div>
  );
}
