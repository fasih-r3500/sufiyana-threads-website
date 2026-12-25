import Link from 'next/link';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import styles from './PhotoLink.module.css';

/** A menu link set in large type over a close photo of the cloth. */
export default function PhotoLink({ link, sizes, className = '', children }) {
  return (
    <Link href={link.href} className={`${styles.link} ${className}`} prefetch={false}>
      <ResponsiveImage
        src={link.photo}
        fill
        sizes={sizes}
        loading="eager"
        localDerivatives
        className={styles.photo}
      />
      <span className={styles.label}>{link.label}</span>
      {children}
    </Link>
  );
}
