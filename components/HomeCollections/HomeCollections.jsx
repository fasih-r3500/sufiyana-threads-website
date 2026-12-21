import Link from 'next/link';
import ProductCard from '@/components/ProductCard/ProductCard';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import styles from './HomeCollections.module.css';

const LOOK_SIZES =
  '(max-width: 767px) calc(100vw - 32px), (min-width: 1280px) 600px, calc((100vw - 80px) / 2)';
const PIECE_SIZES =
  '(max-width: 767px) 44vw, (min-width: 1280px) 198px, calc((100vw - 128px) / 6)';
const CARD_SIZES =
  '(max-width: 767px) calc(50vw - 20px), (min-width: 1280px) 292px, calc((100vw - 112px) / 4)';

/**
 * Home Collections section: the two highlighted collections as tall look
 * photos with their facts and three pieces beneath, then the shop's own card
 * art for every other collection. Pair items and facts arrive computed from
 * the live catalog by buildHomeCollections.
 */
export default function HomeCollections({ pair = [], more = [] }) {
  if (pair.length === 0 && more.length === 0) return null;

  return (
    <section className={styles.section} aria-labelledby="collections-heading">
      <div className={styles.inner}>
        <div className={styles.header}>
          <h2 id="collections-heading" className={styles.heading}>
            Collections
          </h2>
        </div>

        {pair.length > 0 ? (
          <>
            <div className={styles.pair}>
              {pair.map((entry) => (
                <div key={entry.id} className={styles.panel}>
                  <Link href={entry.href} className={styles.look} prefetch={false}>
                    <ResponsiveImage
                      src={entry.lookSrc}
                      alt=""
                      fill
                      sizes={LOOK_SIZES}
                      className={styles.lookImage}
                      localDerivatives
                    />
                    <span className={styles.fade} aria-hidden="true" />
                    <span className={styles.overlay}>
                      {entry.tag ? <span className={styles.tag}>{entry.tag}</span> : null}
                      <h3 className={styles.lookHeading}>{entry.name}</h3>
                      {entry.facts ? <span className={styles.facts}>{entry.facts}</span> : null}
                      <span className={styles.shopLink}>{entry.cta}</span>
                    </span>
                  </Link>

                  {entry.items.length > 0 ? (
                    <div className={styles.pieces} aria-label={`${entry.name} pieces`}>
                      {entry.items.map((product) => (
                        <div key={product.sku} className={styles.piece}>
                          <ProductCard product={product} variant="home" sizes={PIECE_SIZES} />
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </>
        ) : null}

        {more.length > 0 ? (
          <div className={styles.more}>
            <div className={styles.moreHeader}>
              <h3 className={styles.moreHeading}>More collections</h3>
              <Link href="/shop" className={styles.seeAll} prefetch={false}>
                See all in the shop
              </Link>
            </div>
            <div className={styles.cards}>
              {more.map((collection) => (
                <Link
                  key={collection.id}
                  href={collection.href}
                  className={styles.card}
                  prefetch={false}
                >
                  <ResponsiveImage
                    src={collection.art.src}
                    alt={collection.art.alt}
                    width={collection.art.width}
                    height={collection.art.height}
                    sizes={CARD_SIZES}
                    className={styles.cardImage}
                    localDerivatives
                    {...(collection.art.blurDataURL
                      ? { blurDataURL: collection.art.blurDataURL }
                      : {})}
                  />
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
