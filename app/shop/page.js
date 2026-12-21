import ShopCollections from '@/components/ShopCollections/ShopCollections';
import ProductBrowser from '@/components/ProductBrowser/ProductBrowser';
import StoreUnavailable from '@/components/StoreState/StoreUnavailable';
import { getCatalog } from '@/lib/catalog';
import { orderedCollections } from '@/lib/collections';
import { collectionDisplayName } from '@/lib/display';
import { SITE_NAME } from '@/lib/site';
import styles from './Shop.module.css';

// Cached for a minute: HTML can sit at a CDN without showing stale stock for long.
export const revalidate = 60;

export const metadata = {
  title: 'Shop',
  description: 'Browse all Sufiyana Threads collections of handcrafted Pakistani clothing.',
  alternates: { canonical: '/shop' },
  openGraph: {
    title: `Shop | ${SITE_NAME}`,
    description: 'Browse all Sufiyana Threads collections of handcrafted Pakistani clothing.',
    url: '/shop',
  },
};

export default async function ShopPage() {
  const { products, collections, status } = await getCatalog();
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
          <ShopCollections collections={ordered} products={products} />
          {/* Filter and sort state is read from the address in the browser so this
              page keeps its 60 second cache. */}
          <ProductBrowser products={products} collections={ordered} />
        </>
      )}
    </div>
  );
}
