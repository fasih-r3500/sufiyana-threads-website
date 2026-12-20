import HeroCarousel from '@/components/Hero/HeroCarousel';
import ProductCarousel from '@/components/ProductCarousel/ProductCarousel';
import Collections from '@/components/Collections/Collections';
import ProductGrid from '@/components/ProductGrid/ProductGrid';
import LatestReviews from '@/components/LatestReviews/LatestReviews';
import StoreUnavailable from '@/components/StoreState/StoreUnavailable';
import {
  getCatalog,
  getAllProducts,
  getCollections,
  getFeaturedSaleProducts,
  getLatestReviews,
  getNewArrivals,
} from '@/lib/catalog';
import { buildHeroSlides } from '@/lib/hero';
import { SITE_NAME, SOCIAL_LINKS, SITE_URL } from '@/lib/site';
import styles from './home.module.css';

// Cached for a minute: HTML can sit at a CDN without showing stale stock for long.
export const revalidate = 60;

export const metadata = {
  title: `${SITE_NAME} | Pakistani Clothing & Suits`,
  description:
    'Shop Sufiyana Threads for handcrafted Pakistani clothing — embroidered suits, 2-piece and 3-piece sets, made by Pakistani artisans.',
  alternates: { canonical: '/' },
  openGraph: {
    title: `${SITE_NAME} | Pakistani Clothing & Suits`,
    description:
      'Shop Sufiyana Threads for handcrafted Pakistani clothing — embroidered suits, 2-piece and 3-piece sets, made by Pakistani artisans.',
    url: '/',
    type: 'website',
  },
};

export default async function HomePage() {
  const { status } = await getCatalog();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/logo.png`,
    sameAs: SOCIAL_LINKS.map((social) => social.href),
  };

  const unavailable = status === 'unavailable';

  const saleProducts = unavailable ? [] : await getFeaturedSaleProducts(8);
  const newArrivals = unavailable ? [] : await getNewArrivals(24);
  const products = unavailable ? [] : await getAllProducts();
  const collections = unavailable ? [] : await getCollections();
  const reviews = unavailable ? [] : await getLatestReviews(8);
  const heroSlides = buildHeroSlides(collections, products);

  return (
    <div className={styles.page} data-home>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      {unavailable ? (
        <>
          <HeroCarousel slides={heroSlides} />
          <StoreUnavailable />
        </>
      ) : (
        <>
          <HeroCarousel slides={heroSlides} />

          <ProductCarousel
            products={saleProducts}
            eyebrow="The Biggest Savings"
            heading="Featured"
            hint="Our biggest discounts, on pieces available now"
            ariaLabel="Featured sale products"
            prevLabel="Show previous featured products"
            nextLabel="Show next featured products"
          />

          <ProductCarousel
            products={newArrivals}
            eyebrow="Just In"
            heading="New Arrival"
            hint="Explore the latest pieces from Sufiyana Threads"
            ariaLabel="New arrivals"
            prevLabel="Show previous new arrivals"
            nextLabel="Show next new arrivals"
          />

          <Collections />

          <ProductGrid products={products} eyebrow="Curated For You" heading="Our Products" />

          <LatestReviews reviews={reviews} />
        </>
      )}
    </div>
  );
}
