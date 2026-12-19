import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import Link from 'next/link';
import { productPath } from '@/lib/display';
import { formatRs } from '@/lib/money';
import styles from './SeasonEndSlide.module.css';

/**
 * The second hero slide: "Season End Sale — Up to 50% OFF", with the three
 * biggest discounts shown as pieces beside the copy.
 */
export default function SeasonEndSlide({ pieces = [] }) {
  const shown = pieces.slice(0, 3);
  const countClass =
    shown.length === 3 ? styles.count3 : shown.length === 1 ? styles.count1 : undefined;

  return (
    <div className={styles.hero} data-testid="hero-summer">
      <div className={styles.grain} aria-hidden="true" />
      <div className={styles.frameLine} aria-hidden="true" />

      <div className={styles.copy}>
        <span className={styles.eyebrow}>The Final Pieces</span>
        <span className={styles.script}>Season End Sale</span>
        <h1 className={styles.offer}>
          <span className={styles.upTo}>Up to</span>
          <span className={styles.percent}>50%</span>
          <span className={styles.off}>OFF</span>
        </h1>
        <div className={styles.rule} aria-hidden="true">
          <span />
          <i />
          <span />
        </div>
        <p className={styles.tagline}>
          The final pieces in our hand-embroidered Season End Sale, stitched by women artisans in
          village workshops. Once they are gone, they are gone.
        </p>
        <div className={styles.actions}>
          <Link href="/SC26" className={styles.primary} prefetch={false} data-testid="button-shop-summer-sale">
            Shop Season End Sale
          </Link>
          <span className={styles.count}>Selected styles, available now</span>
        </div>
      </div>

      {shown.length === 0 ? null : (
        <div className={`${styles.gallery} ${countClass ?? ''}`}>
          {shown.map((piece, index) => (
            <Link
              key={piece.sku}
              href={productPath(piece)}
              className={styles.piece}
              prefetch={false}
              data-testid={`card-summer-piece-${piece.sku}`}
              style={{ animationDelay: `${120 + index * 110}ms` }}
            >
              <div className={styles.photo}>
                {piece.thumbnail ? (
                  <ResponsiveImage
                    src={piece.thumbnail}
                    alt={piece.title}
                    fill
                    sizes="(max-width: 640px) 34vw, (max-width: 1024px) 24vw, 20vw"
                    preload={index === 0}
                    fetchPriority={index === 0 ? 'high' : 'auto'}
                  />
                ) : null}
                {piece.discount != null ? (
                  <span className={styles.badge}>{piece.discount}% off</span>
                ) : null}
              </div>
              <span className={styles.caption}>
                <span className={styles.name}>{piece.title}</span>
                <span className={styles.price}>
                  <s>{formatRs(piece.price)}</s>
                  {formatRs(piece.salePrice ?? piece.price)}
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
