import Image from 'next/image';
import Link from 'next/link';
import Reveal from '@/components/Reveal/Reveal';
import SectionHeading from '@/components/SectionHeading/SectionHeading';
import { getCollections } from '@/lib/catalog';
import { COLLECTION_ARTWORK, SALE_BANNER_TEXT, orderedCollections } from '@/lib/collections';
import { COLLECTION_BLUR } from '@/lib/blur';
import styles from './Collections.module.css';

export default async function Collections({ heading = 'Collections', eyebrow = 'Discover' }) {
  const collections = orderedCollections(await getCollections()).filter(
    (collection) => COLLECTION_ARTWORK[collection.id],
  );

  if (collections.length === 0) return null;

  return (
    <section id="collections" className={styles.section}>
      <SectionHeading eyebrow={eyebrow} heading={heading} marginBottom="1rem" variant="collection" />

      <div className={styles.grid}>
        {collections.map((collection, index) => {
          const artwork = COLLECTION_ARTWORK[collection.id];
          return (
            <Reveal key={collection.id} delay={index * 100}>
              <Link href={collection.href} className={styles.card} prefetch={false}>
                {collection.onSale ? (
                  <div className={styles.saleBanner}>{SALE_BANNER_TEXT}</div>
                ) : null}
                <Image
                  src={artwork.src}
                  alt={artwork.alt}
                  width={artwork.width}
                  height={artwork.height}
                  sizes="(max-width: 720px) 100vw, 33vw"
                  className={styles.image}
                  placeholder="blur"
                  blurDataURL={COLLECTION_BLUR[collection.id]}
                />
                <div className={styles.overlay} />
                <div className={styles.cardContent}>
                  <span className={styles.exploreLink}>Explore More</span>
                </div>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
