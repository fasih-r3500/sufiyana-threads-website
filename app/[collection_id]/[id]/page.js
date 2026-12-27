import { notFound } from 'next/navigation';
import StoreUnavailable from '@/components/StoreState/StoreUnavailable';
import {
  getAllProducts,
  getCatalog,
  getProduct,
  getProductsByCollection,
  getReviewsForSku,
} from '@/lib/catalog';
import { SHOP_SEGMENT, productLabel, productPath } from '@/lib/display';
import { moreFromCollection, productVideo } from '@/lib/product-page';
import { measurePhotoRatios } from '@/lib/photo-shapes';
import { SITE_NAME, SITE_URL, TWITTER_CARD } from '@/lib/site';
import { getSharePicture } from '@/lib/site-images-request';
import HomeCraft from '@/components/HomeCraft/HomeCraft';
import ProductView from './ProductView';
import styles from './ProductDetail.module.css';

// A minute, though shop reads are reused longer: a page built during an outage recovers soon.
export const revalidate = 60;

/** Every published product is prerendered; anything else renders on demand and 404s. */
export async function generateStaticParams() {
  const products = await getAllProducts();
  return products.map((product) => ({
    collection_id: product.collectionId || SHOP_SEGMENT,
    id: product.sku,
  }));
}

export async function generateMetadata({ params }) {
  const { collection_id: collectionId, id } = await params;
  const product = await getProduct(collectionId, id);

  if (!product) {
    return {
      title: 'Product Not Found',
      description: 'This product could not be found.',
      robots: { index: false, follow: false },
    };
  }

  const label = productLabel(product);
  const description =
    product.description.replace(/[#*_>`]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160) ||
    `${label} from Sufiyana Threads.`;
  const path = productPath(product);

  return {
    title: label,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${label} | ${SITE_NAME}`,
      description,
      url: path,
      type: 'website',
      images: product.thumbnail ? [product.thumbnail] : undefined,
    },
    twitter: { ...TWITTER_CARD, images: [await getSharePicture()] },
  };
}

export default async function ProductPage({ params }) {
  const { collection_id: collectionId, id } = await params;
  const { status } = await getCatalog();
  const product = await getProduct(collectionId, id);

  if (!product) {
    if (status === 'unavailable') {
      return (
        <div className={styles.page}>
          <StoreUnavailable />
        </div>
      );
    }
    notFound();
  }

  // Reviews and rating come from the review route; `rating` is null when a
  // product has no reviews, and nothing falls back to the imported numbers.
  // Photo shapes come from the server so the gallery holds each photo's space
  // before it loads; the video poster follows product.images in the same order.
  const productImages = product.images.length > 0 ? product.images : ['/suit.png'];
  const video = productVideo(product);
  const photoUrls = video ? [...productImages, video.poster] : productImages;
  const [{ reviews, rating }, photoRatios] = await Promise.all([
    getReviewsForSku(product.sku),
    measurePhotoRatios(photoUrls),
  ]);
  const collectionProducts = product.collectionId
    ? await getProductsByCollection(product.collectionId)
    : [];
  const moreProducts = moreFromCollection({ product, products: collectionProducts });
  const path = productPath(product);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    sku: product.sku,
    image: product.images.map((image) => (image.startsWith('http') ? image : `${SITE_URL}${image}`)),
    description: product.description,
    category: product.category,
    aggregateRating: rating
      ? {
          '@type': 'AggregateRating',
          ratingValue: rating.average,
          reviewCount: rating.count,
        }
      : undefined,
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}${path}`,
      priceCurrency: 'PKR',
      price: product.salePrice ?? product.price,
      // A made-to-order piece stays purchasable; a plain sold-out piece does not.
      availability: product.soldOut
        ? 'https://schema.org/SoldOut'
        : product.stock <= 0
          ? 'https://schema.org/PreOrder'
          : 'https://schema.org/InStock',
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <ProductView
        key={product.sku}
        product={product}
        photoRatios={photoRatios}
        reviews={reviews}
        rating={rating}
        moreProducts={moreProducts}
        craft={<HomeCraft />}
      />
    </>
  );
}
