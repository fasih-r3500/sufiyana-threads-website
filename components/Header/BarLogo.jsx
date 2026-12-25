import Image from 'next/image';
import Link from 'next/link';
import { SITE_NAME } from '@/lib/site';
import styles from './Header.module.css';

/** The logo in the middle of the bar, and in the same place on the phone menu's own bar. */
export default function BarLogo() {
  return (
    <Link href="/" className={styles.logo} prefetch={false}>
      <Image src="/logo-transparent.png" alt={SITE_NAME} width={180} height={51} />
    </Link>
  );
}
