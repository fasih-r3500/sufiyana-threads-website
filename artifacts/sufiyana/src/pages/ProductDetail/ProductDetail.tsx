import { useEffect, useState } from 'react';
import { useParams, useLocation } from 'wouter';
import ReactMarkdown from 'react-markdown';
import styles from './ProductDetail.module.css';
import Seo, { SITE_URL } from '@/components/Seo/Seo';
import { supabase } from '@/lib/supabase/client';

interface FormattedProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  collection_name: string;
  collection_id: string;
  price: number;
  description: string;
  rating: number;
  reviewCount: number;
  images: string[];
  sizes: string[];
}

export default function ProductDetail() {
  const params = useParams<{ collection_id: string; id: string }>();
  const [, navigate] = useLocation();

  const [product, setProduct] = useState<FormattedProduct | null>(null);
  const [error, setError] = useState(false);

  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    let cancelled = false;

    async function loadProduct() {
      const { data: rawProduct, error: fetchError } = await supabase
        .from('Products')
        .select('*')
        .eq('sku', params.id)
        .single();

      if (cancelled) return;

      if (fetchError || !rawProduct) {
        setError(true);
        return;
      }

      const images = (rawProduct.images || []).map((path: string) => {
        const { data } = supabase.storage.from('product-images').getPublicUrl(path);
        return data.publicUrl;
      });

      setProduct({
        id: rawProduct.id,
        sku: rawProduct.sku,
        name: rawProduct.sku,
        category: rawProduct.category,
        collection_name: rawProduct.collection_name,
        collection_id: rawProduct.collection_id,
        price: rawProduct.price,
        description: rawProduct.description,
        rating: rawProduct.rating,
        reviewCount: rawProduct.review_count,
        images,
        sizes: rawProduct.sizes || [],
      });
    }

    loadProduct();

    return () => {
      cancelled = true;
    };
  }, [params.id]);

  if (error) {
    return (
      <div>
        <Seo
          title="Product Not Found"
          description="This product could not be found."
          path={`/${params.collection_id}/${params.id}`}
          noindex
        />
        Product not found
      </div>
    );
  }

  if (!product) {
    return null;
  }

  const productPath = `/${product.collection_id}/${product.sku}`;

  return (
    <div className={styles.page}>
      <Seo
        title={`${product.name} — ${product.category}`}
        description={product.description?.slice(0, 160) || `${product.name} from Sufiyana Threads.`}
        path={productPath}
        image={product.images[0]}
        type="product"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          sku: product.sku,
          image: product.images,
          description: product.description,
          category: product.category,
          aggregateRating:
            product.reviewCount > 0
              ? {
                  '@type': 'AggregateRating',
                  ratingValue: product.rating,
                  reviewCount: product.reviewCount,
                }
              : undefined,
          offers: {
            '@type': 'Offer',
            url: `${SITE_URL}${productPath}`,
            priceCurrency: 'PKR',
            price: product.price,
            availability: 'https://schema.org/InStock',
          },
        }}
      />
      <div
        className={styles.collection}
        onClick={() => navigate(`/${product.collection_id}`)}
      >
        ← To {product.collection_name}
      </div>

      <div className={styles.container}>
        <div className={styles.gallery}>
          <div className={styles.thumbnails}>
            {product.images.map((img, i) => (
              <button
                key={i}
                onClick={() => setSelectedImage(i)}
                className={`${styles.thumb} ${selectedImage === i ? styles.thumbActive : ''}`}
              >
                <img src={img} alt={`${product.name} ${i + 1}`} className={styles.thumbImg} />
              </button>
            ))}
          </div>

          <div className={styles.mainImage}>
            <img src={product.images[selectedImage]} alt={product.name} className={styles.mainImg} />
          </div>
        </div>

        <div className={styles.info}>
          <span className={styles.category}>{product.category}</span>
          <h1 className={styles.name}>{product.name}</h1>

          <div className={styles.ratingRow}>
            <div className={styles.stars}>
              {Array.from({ length: 5 }).map((_, i) => (
                <span key={i} className={i < product.rating ? styles.starFilled : styles.starEmpty}>
                  ★
                </span>
              ))}
            </div>
            <span className={styles.reviewCount}>({product.reviewCount} reviews)</span>
          </div>

          <p className={styles.price}>PKR {product.price.toLocaleString()}</p>

          <div className={styles.divider} />

          <div className={styles.selectorGroup}>
            <p className={styles.selectorLabel}>
              Size <span className={styles.selectorValue}>{selectedSize ?? 'Select a size'}</span>
            </p>
            <div className={styles.sizes}>
              {product.sizes.map((size) => (
                <button
                  key={size}
                  onClick={() => setSelectedSize(size)}
                  className={`${styles.sizeBtn} ${selectedSize === size ? styles.sizeActive : ''}`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.divider} />

          <div className={styles.selectorGroup}>
            <p className={styles.selectorLabel}>Quantity</p>
            <div className={styles.quantity}>
              <button
                className={styles.qtyBtn}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <span className={styles.qtyValue}>{quantity}</span>
              <button className={styles.qtyBtn} onClick={() => setQuantity((q) => q + 1)}>
                +
              </button>
            </div>
          </div>

          <div className={styles.buttons}>
            <button className={styles.btnPrimary}>Add to Cart</button>
            <button className={styles.btnSecondary}>Buy Now</button>
          </div>

          <div className={styles.divider} />

          <div className={styles.descGroup}>
            <h3 className={styles.descHeading}>Product Description</h3>
            <div className={styles.description}>
              <ReactMarkdown>{product.description}</ReactMarkdown>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.reviews}>
        <h2 className={styles.reviewsHeading}>Customer Reviews</h2>

        <div className={styles.reviewSummary}>
          <div className={styles.reviewScore}>
            <span className={styles.scoreBig}>{product.rating}.0</span>
            <div className={styles.stars}>
              {Array.from({ length: 5 }).map((_, i) => (
                <span key={i} className={i < product.rating ? styles.starFilled : styles.starEmpty}>
                  ★
                </span>
              ))}
            </div>
            <span className={styles.reviewCount}>{product.reviewCount} reviews</span>
          </div>
        </div>

        <div className={styles.reviewList}>
          {[
            {
              name: 'Ayesha K.',
              rating: 5,
              comment:
                'Absolutely beautiful suit. The embroidery is stunning and the fabric quality is excellent.',
              date: 'April 2026',
            },
            {
              name: 'Sana M.',
              rating: 4,
              comment: 'Loved the design and stitching. Delivery was on time. Would definitely order again.',
              date: 'March 2026',
            },
            {
              name: 'Fatima R.',
              rating: 4,
              comment: 'Great quality for the price. The color is exactly as shown in the pictures.',
              date: 'March 2026',
            },
          ].map((review, i) => (
            <div key={i} className={styles.reviewCard}>
              <div className={styles.reviewHeader}>
                <div className={styles.reviewerInitial}>{review.name[0]}</div>
                <div>
                  <p className={styles.reviewerName}>{review.name}</p>
                  <p className={styles.reviewDate}>{review.date}</p>
                </div>
                <div className={styles.reviewStars}>
                  {Array.from({ length: 5 }).map((_, j) => (
                    <span key={j} className={j < review.rating ? styles.starFilled : styles.starEmpty}>
                      ★
                    </span>
                  ))}
                </div>
              </div>
              <p className={styles.reviewComment}>{review.comment}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
