import Collections from '@/components/Collections/Collections';
import ProductGrid from '@/components/ProductGrid/ProductGrid';
import StoreUnavailable from '@/components/StoreState/StoreUnavailable';
import { getCatalog } from '@/lib/catalog';
import { SITE_NAME } from '@/lib/site';
import styles from './Shop.module.css';

export const dynamic = 'force-dynamic';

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
  const { products, status } = await getCatalog();

  return (
    <div className={styles.page}>
      {status === 'unavailable' ? (
        <StoreUnavailable />
      ) : (
        <>
          <Collections />
          <ProductGrid products={products} eyebrow="Shop" heading="All Products" />
        </>
      )}
    </div>
  );
}
