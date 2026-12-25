import Link from 'next/link';
import styles from './Footer.module.css';

/** One column's links, with whatever else that column lists after them. */
export default function FooterLinks({ links, children }) {
  return (
    <ul className={styles.list}>
      {links.map((link) => (
        <li key={link.href}>
          <Link href={link.href} prefetch={false}>
            {link.label}
          </Link>
        </li>
      ))}
      {children}
    </ul>
  );
}
