import Link from 'next/link';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import { phoneCropProps } from '@/lib/media';
import styles from './CollectionMore.module.css';

const CARD_SIZES = '(max-width: 767px) 150px, (min-width: 1280px) 230px, calc((100vw - 128px) / 5)';

/**
 * More collections band at the end of a collection page: every other collection in
 * the shared order with its card art and facts line, five across on desktop and a
 * sideways rail on phone. Data arrives from buildMoreCollections on the server.
 */
export default function CollectionMore({ collections = [] }) {
  if (collections.length === 0) return null;

  return (
    <section className={styles.band} aria-labelledby="more-collections-heading">
      <div className={styles.inner}>
        <div className={styles.header}>
          <h2 id="more-collections-heading" className={styles.heading}>
            More collections
          </h2>
          <Link href="/shop" className={styles.seeAll} prefetch={false}>
            See all in the shop
          </Link>
        </div>

        <div className={styles.cards}>
          {collections.map((collection) => (
            <Link
              key={collection.id}
              draggable={false}
              href={collection.href}
              className={styles.card}
              prefetch={false}
              title={collection.name}
              aria-label={collection.facts ? `${collection.name}: ${collection.facts}` : collection.name}
            >
              <span className={styles.art}>
                <ResponsiveImage
                  src={collection.art.src}
                  draggable={false}
                  {...phoneCropProps(collection.art, 767)}
                  alt=""
                  width={collection.art.width}
                  height={collection.art.height}
                  sizes={CARD_SIZES}
                  className={styles.image}
                  localDerivatives
                  {...(collection.art.blurDataURL
                    ? { blurDataURL: collection.art.blurDataURL }
                    : {})}
                />
              </span>
              {collection.facts ? <span className={styles.facts}>{collection.facts}</span> : null}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
