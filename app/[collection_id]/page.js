import { notFound } from 'next/navigation';
import StoreUnavailable from '@/components/StoreState/StoreUnavailable';
import CollectionMore from '@/components/CollectionMore/CollectionMore';
import CollectionReviews from '@/components/CollectionReviews/CollectionReviews';
import CollectionCraft from '@/components/CollectionCraft/CollectionCraft';
import { getCatalog, getCollection, getCollectionReviews, getCollections, getMoreCollections } from '@/lib/catalog';
import { SITE_NAME, SITE_URL, TWITTER_CARD } from '@/lib/site';
import { getSharePicture } from '@/lib/site-images-request';
import CollectionBrowser from './CollectionBrowser';
import styles from './CollectionDetail.module.css';

// A minute, though shop reads are reused longer: a page built during an outage recovers soon.
export const revalidate = 60;

/** Known collections are prerendered and revalidated; unknown ones render on demand and 404. */
export async function generateStaticParams() {
  const collections = await getCollections();
  return collections.map((collection) => ({ collection_id: collection.id }));
}

export async function generateMetadata({ params }) {
  const { collection_id: collectionId } = await params;
  const collection = await getCollection(collectionId);

  if (!collection) {
    return {
      title: 'Collection Not Found',
      description: 'This collection could not be found.',
      robots: { index: false, follow: false },
    };
  }

  const cardPhoto = collection.siteCard?.wideSrc ?? collection.banner;
  const description = `Shop the ${collection.name} collection at Sufiyana Threads — handcrafted Pakistani suits and clothing.`;

  return {
    title: collection.name,
    description,
    alternates: { canonical: `/${collection.id}` },
    openGraph: {
      title: `${collection.name} | ${SITE_NAME}`,
      description,
      url: `/${collection.id}`,
      // The collection's card photo leads when it has one; the first product's photo is the
      // unchanged fallback.
      images: cardPhoto
        ? [cardPhoto]
        : collection.products[0]?.thumbnail
          ? [collection.products[0].thumbnail]
          : undefined,
    },
    twitter: { ...TWITTER_CARD, images: [await getSharePicture()] },
  };
}

export default async function CollectionPage({ params }) {
  const { collection_id: collectionId } = await params;
  const { status } = await getCatalog();
  const collection = await getCollection(collectionId);

  if (!collection) {
    if (status === 'unavailable') {
      return (
        <div className={styles.page}>
          <StoreUnavailable />
        </div>
      );
    }
    notFound();
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: collection.name,
    url: `${SITE_URL}/${collection.id}`,
  };

  const [moreCollections, reviews] = await Promise.all([
    getMoreCollections(collection.id),
    getCollectionReviews(collection.id),
  ]);

  return (
    <div className={styles.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <CollectionBrowser key={collection.id} collection={collection} />
      <CollectionMore collections={moreCollections} />
      <CollectionReviews reviews={reviews} collectionName={collection.name} />
      <CollectionCraft />
    </div>
  );
}
