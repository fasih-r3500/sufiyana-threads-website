import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import Link from 'next/link';
import Reveal from '@/components/Reveal/Reveal';
import SectionHeading from '@/components/SectionHeading/SectionHeading';
import { getCollections } from '@/lib/catalog';
import {
  SALE_BANNER_TEXT,
  collectionCardArt,
  collectionCardSizes,
} from '@/lib/collections';
import styles from './Collections.module.css';

export default async function Collections({ heading = 'Collections', eyebrow = 'Discover' }) {
  // A banner from collection metadata (the importer writes it) joins the collections whose
  // artwork ships in this repository; neither present means the collection is not a card.
  const cards = (await getCollections())
    .map((collection) => ({ collection, art: collectionCardArt(collection) }))
    .filter((card) => card.art);

  if (cards.length === 0) return null;

  // The cards share the row, so the width hint is one card's real width for this many cards.
  const sizes = collectionCardSizes(cards.length);

  return (
    <section id="collections" className={styles.section}>
      <SectionHeading eyebrow={eyebrow} heading={heading} marginBottom="1rem" variant="collection" />

      <div className={styles.grid}>
        {cards.map(({ collection, art }, index) => (
          <Reveal key={collection.id} delay={index * 100}>
            <Link href={collection.href} className={styles.card} prefetch={false}>
              {collection.onSale ? (
                <div className={styles.saleBanner}>{SALE_BANNER_TEXT}</div>
              ) : null}
              <ResponsiveImage
                src={art.src}
                alt={art.alt}
                width={art.width}
                height={art.height}
                sizes={sizes}
                className={styles.image}
                localDerivatives
                {...(art.blurDataURL ? { blurDataURL: art.blurDataURL } : {})}
              />
              <div className={styles.overlay} />
              <div className={styles.cardContent}>
                <span className={styles.exploreLink}>Explore More</span>
              </div>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
