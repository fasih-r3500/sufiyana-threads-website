import StoreUnavailable from '@/components/StoreState/StoreUnavailable';
import { getCatalog, getCollection } from '@/lib/catalog';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import CollectionBrowser from './CollectionBrowser';
import styles from './CollectionDetail.module.css';

export const dynamic = 'force-dynamic';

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

  const description = `Shop the ${collection.name} collection at Sufiyana Threads — handcrafted Pakistani suits and clothing.`;

  return {
    title: collection.name,
    description,
    alternates: { canonical: `/${collection.id}` },
    openGraph: {
      title: `${collection.name} | ${SITE_NAME}`,
      description,
      url: `/${collection.id}`,
      images: collection.products[0]?.thumbnail ? [collection.products[0].thumbnail] : undefined,
    },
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
    return <div className={styles.page}>Collection not found</div>;
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: collection.name,
    url: `${SITE_URL}/${collection.id}`,
  };

  return (
    <div className={styles.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <CollectionBrowser collection={collection} />
    </div>
  );
}
