import Link from 'next/link';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import styles from './PhotoLink.module.css';

/**
 * A menu link set in large type over a close photo of the cloth: the one staff published for its
 * place, else the website's own. No photo is asked for until `settled` says which.
 */
export default function PhotoLink({ link, photos, settled, sizes, className = '', children }) {
  return (
    <Link href={link.href} className={`${styles.link} ${className}`} prefetch={false}>
      {settled ? (
        <ResponsiveImage
          src={photos[link.place] ?? link.photo}
          fill
          sizes={sizes}
          loading="eager"
          localDerivatives
          className={styles.photo}
        />
      ) : null}
      <span className={styles.label}>{link.label}</span>
      {children}
    </Link>
  );
}
