import HeroCarousel from '@/components/Hero/HeroCarousel';
import HomeFeatured from '@/components/HomeFeatured/HomeFeatured';
import HomeCollections from '@/components/HomeCollections/HomeCollections';
import HomeCraft from '@/components/HomeCraft/HomeCraft';
import HomeReviews from '@/components/HomeReviews/HomeReviews';
import HomeQuestions from '@/components/HomeQuestions/HomeQuestions';
import StoreUnavailable from '@/components/StoreState/StoreUnavailable';
import {
  getCatalog,
  getBestSellers,
  getCollections,
  getLatestReviews,
  getNewArrivals,
} from '@/lib/catalog';
import { FEATURED_SIZE, buildHomeCollections, trendingRow } from '@/lib/home';
import { FEATURED_POOL_SIZE } from '@/lib/home-constants';
import { buildHeroSlides } from '@/lib/hero';
import { withSitePhotos } from '@/lib/collections';
import { getSharePicture, getSiteImages } from '@/lib/site-images-request';
import { whatsappUrl } from '@/lib/whatsapp';
import { SITE_NAME, SOCIAL_LINKS, SITE_URL, TWITTER_CARD } from '@/lib/site';
import styles from './home.module.css';

// A minute, though shop reads are reused longer: a page built during an outage recovers soon.
export const revalidate = 60;

export async function generateMetadata() {
  const picture = await getSharePicture();

  return {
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
      images: [picture],
    },
    twitter: { ...TWITTER_CARD, images: [picture] },
  };
}

export default async function HomePage() {
  const [{ status, products }, { images: siteImages }] = await Promise.all([
    getCatalog(),
    getSiteImages(),
  ]);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/logo.png`,
    sameAs: SOCIAL_LINKS.map((social) => social.href),
  };

  const unavailable = status === 'unavailable';

  const [newArrivals, bestSellers, reviews, collections] = unavailable
    ? [[], [], [], []]
    : await Promise.all([
        getNewArrivals(FEATURED_POOL_SIZE),
        getBestSellers(FEATURED_POOL_SIZE),
        getLatestReviews(8),
        getCollections(),
      ]);

  const showBestSellers = bestSellers.length >= FEATURED_SIZE;
  const initialNewArrivals = newArrivals.slice(0, FEATURED_SIZE);
  const secondary = showBestSellers ? bestSellers : unavailable ? [] : trendingRow(
    products,
    FEATURED_POOL_SIZE,
    initialNewArrivals,
  );
  const trending = showBestSellers ? [] : secondary;
  const heroSlides = buildHeroSlides(collections, products, siteImages);
  // Collection rails skip only the cards initially on show in the Featured row;
  // loaded cards beyond the first batch stay available under their collection.
  const featuredProducts = [
    ...initialNewArrivals,
    ...secondary.slice(0, FEATURED_SIZE),
  ];
  const { pair, more } = buildHomeCollections({
    collections: collections.map((collection) => withSitePhotos(collection, siteImages)),
    products,
    featuredProducts,
  });
  const questionsWhatsAppHref = whatsappUrl("Hello Sufiyana Threads! I have a question.");

  return (
    <div className={styles.page} data-home>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <HeroCarousel slides={heroSlides} />

      {unavailable ? (
        <StoreUnavailable />
      ) : (
        <>
          <HomeFeatured
            newArrivals={newArrivals}
            bestSellers={bestSellers}
            trending={trending}
          />
          <HomeCollections pair={pair} more={more} />
          <HomeCraft />
          <HomeReviews reviews={reviews} />
          <HomeQuestions whatsappHref={questionsWhatsAppHref} />
        </>
      )}
    </div>
  );
}
