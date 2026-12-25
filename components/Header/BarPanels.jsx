import Link from 'next/link';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import { MENU } from '@/lib/site';
import PhotoLink from './PhotoLink';
import { useMenuCollections } from './useMenuCollections';
import styles from './BarPanels.module.css';

/** Opens under the bar's Suits word: the three suit links, then a photo of each kind. */
export function SuitsPanel({ id }) {
  const { three, two, all } = MENU.suits;
  const { photos, settled } = useMenuCollections(true);

  return (
    <div id={id} className={`${styles.panel} ${styles.suits}`}>
      <ul className={styles.suitLinks}>
        {[three, two, all].map((link) => (
          <li key={link.href}>
            <Link href={link.href} prefetch={false}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
      {[three, two].map((link) => (
        <PhotoLink
          key={link.href}
          link={link}
          photos={photos}
          settled={settled}
          sizes="42vw"
          className={styles.tile}
        />
      ))}
    </div>
  );
}

/** Opens under the bar's Collections word: each collection's card picture and name. */
export function CollectionsPanel({ id }) {
  const { collections, settled } = useMenuCollections(true);

  return (
    <div id={id} className={`${styles.panel} ${styles.collections}`}>
      {/* Firefox gives a box that can scroll a Tab stop of its own. The links inside are stops
          already, and focusing one scrolls it into view. */}
      <ul className={styles.cards} tabIndex={-1}>
        {collections.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className={styles.card} prefetch={false}>
              <span className={styles.frame}>
                {settled ? (
                  <ResponsiveImage
                    src={link.photo}
                    fill
                    sizes="220px"
                    loading="eager"
                    localDerivatives
                    className={styles.cardPhoto}
                  />
                ) : null}
              </span>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
