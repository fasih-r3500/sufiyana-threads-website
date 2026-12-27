import ShopCollections from '@/components/ShopCollections/ShopCollections';
import ProductBrowser from '@/components/ProductBrowser/ProductBrowser';
import StoreUnavailable from '@/components/StoreState/StoreUnavailable';
import { getCatalog } from '@/lib/catalog';
import { orderedCollections, withSitePhotos } from '@/lib/collections';
import { collectionDisplayName } from '@/lib/display';
import { SITE_NAME, TWITTER_CARD } from '@/lib/site';
import { getSharePicture, getSiteImages } from '@/lib/site-images-request';
import styles from './Shop.module.css';

// A minute, though shop reads are reused longer: a page built during an outage recovers soon.
export const revalidate = 60;

export async function generateMetadata() {
  const picture = await getSharePicture();

  return {
    title: 'Shop',
    description: 'Browse all Sufiyana Threads collections of handcrafted Pakistani clothing.',
    alternates: { canonical: '/shop' },
    openGraph: {
      title: `Shop | ${SITE_NAME}`,
      description: 'Browse all Sufiyana Threads collections of handcrafted Pakistani clothing.',
      url: '/shop',
      images: [picture],
    },
    twitter: { ...TWITTER_CARD, images: [picture] },
  };
}

export default async function ShopPage() {
  const [{ products, collections, status }, { images: siteImages }] = await Promise.all([
    getCatalog(),
    getSiteImages(),
  ]);
  const ordered = orderedCollections(collections ?? []).map((collection) => ({
    ...collection,
    name: collectionDisplayName(collection.id, collection.name),
  }));

  return (
    <div className={styles.page}>
      {status === 'unavailable' ? (
        <StoreUnavailable />
      ) : (
        <>
          <div className={styles.titleWrap}>
            <h1 className={styles.title}>Shop</h1>
          </div>
          <ShopCollections
            collections={ordered.map((collection) => withSitePhotos(collection, siteImages))}
            products={products}
          />
          {/* Filter and sort state is read from the address in the browser so this
              page keeps its 60 second cache. */}
          <ProductBrowser products={products} collections={ordered} />
        </>
      )}
    </div>
  );
}
