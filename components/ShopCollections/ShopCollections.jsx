import Link from 'next/link';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import { collectionCardArt } from '@/lib/collections';
import { belongsToCollection } from '@/lib/store';
import styles from './ShopCollections.module.css';

// Six cards in one desktop row (1280 px content minus 64 px padding and five 16 px gaps).
const CARD_SIZES =
  '(max-width: 767px) 128px, (min-width: 1280px) 190px, calc((100vw - 64px - 80px) / 6)';

/** Shop Collections row: six collection cards in COLLECTION_ORDER, each opening its page. */
export default function ShopCollections({ collections = [], products = [] }) {
  const cards = collections
    .map((collection) => ({
      collection,
      art: collectionCardArt(collection),
      count: products.filter((product) => belongsToCollection(product, collection.id)).length,
    }))
    .filter((card) => card.art);

  if (cards.length === 0) return null;

  return (
    <section
      className={styles.section}
      aria-labelledby="shop-collections-heading"
    >
      <h2 id="shop-collections-heading" className={styles.heading}>
        Collections
      </h2>
      <div className={styles.rail}>
        {cards.map(({ collection, art, count }) => (
          <Link
            key={collection.id}
            href={collection.href ?? `/${collection.id}`}
            className={styles.card}
            prefetch={false}
            aria-label={`${collection.name}, ${count} ${count === 1 ? 'piece' : 'pieces'}`}
          >
            <span className={styles.imageWrap}>
              <ResponsiveImage
                src={art.src}
                alt={art.alt ?? collection.name}
                width={art.width}
                height={art.height}
                sizes={CARD_SIZES}
                className={styles.image}
                localDerivatives
                {...(art.blurDataURL ? { blurDataURL: art.blurDataURL } : {})}
              />
            </span>
            <span className={styles.count}>
              {count} {count === 1 ? 'piece' : 'pieces'}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
