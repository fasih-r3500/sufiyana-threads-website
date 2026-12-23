'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import Link from 'next/link';
import Markdown from 'react-markdown';
import { collectionPath, productLabel, productPath, productReference } from '@/lib/display';
import { formatPkr } from '@/lib/money';
import { SITE_URL } from '@/lib/site';
import { whatsappEnabled, whatsappUrl } from '@/lib/whatsapp';
import useDeferredVideo from '@/components/Motion/useDeferredVideo';
import { addItemAction } from '@/lib/checkout/actions';
import { useMarketingConsent } from '@/components/MarketingConsent/useMarketingConsent';
import { effectiveUnitPrice } from '@/lib/meta/core';
import { trackAddToCart, trackContact, trackViewContent } from '@/lib/meta/client';
import styles from './ProductDetail.module.css';
import reviewStyles from '@/components/LatestReviews/ReviewCards.module.css';

const SIZE_GUIDE_ROWS = [
  ['Chest', '20', '22', '24'],
  ['Waist', '19', '21', '23'],
  ['Hip', '23', '24', '25'],
  ['Shoulder', '15', '15.5', '16'],
  ['Daman', '25', '26', '27'],
  ['Sleeves', '22', '22', '22'],
  ['Trouser length', '38', '39', '40'],
];

const PauseIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="11"
    height="11"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="14" y="3" width="5" height="18" rx="1" />
    <rect x="5" y="3" width="5" height="18" rx="1" />
  </svg>
);

const PlayIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="11"
    height="11"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polygon points="6 3 20 12 6 21 6 3" />
  </svg>
);

const TRUST = [
  {
    label: 'Empowering Women Through Craft',
    icon: (
      <>
        <path d="M12 5a3 3 0 1 1 3 3m-3-3a3 3 0 1 0-3 3m3-3v1M9 8a3 3 0 1 0 3 3M9 8h1m5 0a3 3 0 1 1-3 3m3-3h-1m-2 3v-1" />
        <circle cx="12" cy="8" r="2" />
        <path d="M12 10v12" />
        <path d="M12 22c4.2 0 7-1.667 7-5-4.2 0-7 1.667-7 5Z" />
        <path d="M12 22c-4.2 0-7-1.667-7-5 4.2 0 7 1.667 7 5Z" />
      </>
    ),
  },
  {
    label: 'Premium Materials, Thoughtfully Chosen',
    icon: (
      <>
        <path d="M10.5 3 8 9l4 13 4-13-2.5-6" />
        <path d="M17 3a2 2 0 0 1 1.6.8l3 4a2 2 0 0 1 .013 2.382l-7.99 10.986a2 2 0 0 1-3.247 0l-7.99-10.986A2 2 0 0 1 2.4 7.8l2.998-3.997A2 2 0 0 1 7 3z" />
        <path d="M2 9h20" />
      </>
    ),
  },
  {
    label: 'Handmade Artistry, Weeks in the Making',
    icon: (
      <>
        <path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z" />
        <path d="M20 2v4" />
        <path d="M22 4h-4" />
        <circle cx="4" cy="20" r="2" />
      </>
    ),
  },
];

const CRAFT_SOURCES = [
  { src: '/videos/craft-handwork.webm', type: 'video/webm' },
  { src: '/videos/craft-handwork.mp4', type: 'video/mp4' },
];

/** Most of the catalog's photos are 2:3; used only until an unmeasured photo has loaded. */
const USUAL_PHOTO_RATIO = 2 / 3;

const MAIN_PHOTO_SIZES =
  '(max-width: 480px) 100vw, (max-width: 768px) calc(100vw - 2.5rem), 608px';

function naturalRatio(node) {
  return node.naturalHeight > 0 ? node.naturalWidth / node.naturalHeight : null;
}

export default function ProductView({ product, photoRatios = [], reviews = [], rating = null }) {
  const consent = useMarketingConsent();
  const [selectedImage, setSelectedImage] = useState(0);
  // A one-size piece has exactly one variant: preselect it so the bag button works.
  const [selectedSize, setSelectedSize] = useState(
    product.sizes.length === 1 ? product.sizes[0] : null,
  );
  const [quantity, setQuantity] = useState(1);
  const [bagState, setBagState] = useState({ status: 'idle', message: '' });
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [mainLoaded, setMainLoaded] = useState(false);
  // The photo whose shape the frame has now, and its ratio as loaded.
  const [framed, setFramed] = useState({ index: 0, loadedRatio: null });
  const mainImage = useRef(null);
  // The craft clip is click-to-play on every connection and device.
  const {
    videoRef: craftVideoRef,
    src: craftSrc,
    playing: craftPlaying,
    toggle: toggleCraftVideo,
    onPlay: onCraftPlay,
    onPause: onCraftPause,
  } = useDeferredVideo({ candidates: CRAFT_SOURCES, auto: false });

  // The frame changes shape once the chosen photo is in, not on the tap, so the photo it
  // replaces is never cropped to the new shape.
  const showLoadedPhoto = (node) => {
    setMainLoaded(true);
    setFramed({ index: selectedImage, loadedRatio: naturalRatio(node) });
  };

  // A cached image may finish before hydration, so `onLoad` alone is not enough. This runs for
  // the first photo only: right after a tap, `complete` can still describe the previous one.
  useEffect(() => {
    const node = mainImage.current;
    if (!node?.complete) return;
    setMainLoaded(true);
    setFramed({ index: 0, loadedRatio: naturalRatio(node) });
  }, []);

  // The measured ratio wins over the loaded one: each derivative width rounds its height, and
  // switching between the two would nudge the page by a pixel as the photo arrives.
  const firstRatio = photoRatios[0] ?? USUAL_PHOTO_RATIO;
  const frameRatio = photoRatios[framed.index] ?? framed.loadedRatio ?? USUAL_PHOTO_RATIO;

  const path = productPath(product);
  const name = product.name ?? product.title;
  const label = productLabel(product);
  const reference = productReference(product);
  const metaSku = product.sku;
  const metaName = label;
  const metaCategory = product.category;
  const metaUnitPrice = effectiveUnitPrice(product.price, product.salePrice);
  // The size chart from store metadata (the product's own, else its collection's), already
  // validated in lib/store.js. Null means the product keeps the storefront's default guide.
  const sizeChart = product.sizeChart ?? null;

  useEffect(() => {
    if (consent !== 'accepted' || !metaSku) return;
    trackViewContent({
      sku: metaSku,
      name: metaName,
      category: metaCategory,
      unitPrice: metaUnitPrice,
    });
  }, [consent, metaSku, metaName, metaCategory, metaUnitPrice]);
  const saleBadge = product.discount != null ? `SALE \u00a0 ${product.discount}% OFF` : null;
  const images = product.images.length > 0 ? product.images : ['/suit.png'];

  // Only what the review route reports: no seeded or imported rating is shown.
  const reviewCount = rating?.count ?? reviews.length;
  const reviewScore = rating?.average ?? null;

  const chosenVariant =
    product.sizeVariants?.find((entry) => entry.size === selectedSize) ??
    (product.sizeVariants?.length === 1 ? product.sizeVariants[0] : null);

  const addToBag = async () => {
    if (!chosenVariant || bagState.status === 'adding') return;
    setBagState({ status: 'adding', message: '' });

    const result = await addItemAction({
      variantId: chosenVariant.variantId,
      quantity,
    });

    if (!result.ok) {
      setBagState({ status: 'error', message: result.error });
      return;
    }

    setBagState({ status: 'added', message: 'Added to your bag.' });
    trackAddToCart({
      sku: metaSku,
      name: metaName,
      category: metaCategory,
      quantity,
      unitPrice: metaUnitPrice,
    });
    window.dispatchEvent(new CustomEvent('cart:open'));
  };

  return (
    <div className={styles.page}>
      <Link href={collectionPath(product)} className={styles.collection} prefetch={false}>
        ← To {product.collectionDisplayName || product.collectionName || 'Shop'}
      </Link>

      <div className={styles.container}>
        <div
          className={styles.gallery}
          style={{ '--first-ratio': firstRatio, '--frame-ratio': frameRatio }}
        >
          {images.length > 1 ? (
            <div className={styles.thumbnails}>
              {images.map((image, index) => (
                <button
                  key={image}
                  type="button"
                  onClick={() => setSelectedImage(index)}
                  className={`${styles.thumb} ${selectedImage === index ? styles.thumbActive : ''}`}
                >
                  <ResponsiveImage
                    src={image}
                    alt={`${name} ${index + 1}`}
                    fill
                    sizes="76px"
                    className={styles.thumbImg}
                  />
                </button>
              ))}
            </div>
          ) : null}

          <div className={styles.mainImageArea}>
            <div className={styles.mainImage}>
              {saleBadge ? <span className={styles.imageSaleBadge}>{saleBadge}</span> : null}
              {images[selectedImage] === '/suit.png' ? (
                <Image
                  ref={mainImage}
                  src="/suit.png"
                  alt={name}
                  fill
                  sizes={MAIN_PHOTO_SIZES}
                  className={`${styles.mainImg} ${mainLoaded ? styles.mainImgLoaded : ''}`}
                  onLoad={(event) => showLoadedPhoto(event.currentTarget)}
                  preload
                />
              ) : (
                <ResponsiveImage
                  ref={mainImage}
                  src={images[selectedImage]}
                  alt={name}
                  fill
                  sizes={MAIN_PHOTO_SIZES}
                  className={`${styles.mainImg} ${mainLoaded ? styles.mainImgLoaded : ''}`}
                  onLoad={(event) => showLoadedPhoto(event.currentTarget)}
                  preload
                  loading="eager"
                  fetchPriority="high"
                />
              )}
            </div>
          </div>
        </div>

        <div className={styles.info}>
          {product.isNewArrival ? <span className={styles.newBadge}>New Arrival</span> : null}
          <div className={styles.nameBlock}>
            <div className={styles.nameRow}>
              <h1 className={styles.name}>{name}</h1>
              {product.urdu ? (
                <span className={styles.urdu} lang="ur" dir="rtl">
                  {product.urdu}
                </span>
              ) : null}
            </div>
            {product.subtitle ? <p className={styles.subtitle}>{product.subtitle}</p> : null}
            {product.codeBasedTitle ? null : <p className={styles.code}>Code {product.sku}</p>}
          </div>

          <div className={styles.banner} data-testid="banner-product-craft">
            <div
              className={styles.media}
              aria-hidden="true"
              onClick={toggleCraftVideo}
              data-testid="craft-video-media"
            >
              {/* A 3-second, 240 px close-up cut for this banner: the 12 s hero
                  film was 83-85% of this page's bytes. */}
              <video
                ref={craftVideoRef}
                className={styles.video}
                src={craftSrc ?? undefined}
                onPlay={onCraftPlay}
                onPause={onCraftPause}
                loop
                muted
                playsInline
                preload="none"
                poster="/videos/craft-handwork-poster.jpg"
              />
            </div>
            <div className={styles.copy}>
              <p className={styles.headline}>100% Handmade Artisanal Clothing</p>
              <p className={styles.sub}>
                <span className={styles.diamond} aria-hidden="true" />
                Hand-Embroidered
              </p>
            </div>
            <button
              type="button"
              className={styles.toggle}
              aria-label={craftPlaying ? 'Pause embroidery video' : 'Play embroidery video'}
              title={craftPlaying ? 'Pause embroidery video' : 'Play embroidery video'}
              onClick={toggleCraftVideo}
              data-testid="button-craft-video-toggle"
            >
              {craftPlaying ? <PauseIcon /> : <PlayIcon />}
            </button>
          </div>

          <p className={styles.price}>
            {product.onSale ? (
              <>
                <span className={styles.oldPrice}>{formatPkr(product.price)}</span>{' '}
                <span className={styles.salePrice}>{formatPkr(product.salePrice)}</span>
                <span className={styles.saleTag}>SALE · {product.discount}% OFF</span>
              </>
            ) : (
              formatPkr(product.price)
            )}
          </p>

          {product.soldOut ? (
            <div className={styles.customOrderNote}>
              <span className={styles.availabilityOut}>Sold out</span>
              <p className={styles.customOrderText}>
                This piece is sold out for now. Message us and we will tell you if it can be
                remade.
              </p>
            </div>
          ) : product.madeToOrder && product.stock <= 0 ? (
            <div className={styles.customOrderNote}>
              <span className={styles.availabilityOut}>Made to order</span>
              <p className={styles.customOrderText}>
                This dress can be prepared in 2–3 weeks as a custom order. Place your order and we
                will craft it especially for you.
              </p>
              {whatsappEnabled ? (
                <a
                  href={whatsappUrl(
                    `Hello Sufiyana Threads! I'm interested in a custom order of ${reference}. ${SITE_URL}${path}`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.whatsappCustomLink}
                  onClick={() => trackContact('product_custom_order_whatsapp')}
                >
                  Discuss your custom order on WhatsApp →
                </a>
              ) : null}
            </div>
          ) : product.lowStock ? (
            <div className={styles.lowStockNotice} role="status" aria-live="polite">
              <p className={styles.lowStockText}>
                Hurry! Only <strong>{product.stock}</strong> left in stock.
              </p>
              <div
                className={styles.stockMeter}
                role="progressbar"
                aria-label={`${product.stock} items left in stock`}
                aria-valuemin={0}
                aria-valuemax={12}
                aria-valuenow={product.stock}
              >
                <span
                  className={styles.stockMeterFill}
                  style={{ width: `${Math.min(100, (product.stock / 12) * 100)}%` }}
                />
              </div>
            </div>
          ) : (
            <p className={styles.availabilityIn}>In stock</p>
          )}

          <div className={styles.divider} />

          <div className={styles.selectorGroup}>
            <p className={styles.selectorLabel}>
              Size <span className={styles.selectorValue}>{selectedSize ?? 'Select a size'}</span>
            </p>
            <div className={styles.sizes}>
              {product.sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setSelectedSize(size)}
                  className={`${styles.sizeBtn} ${selectedSize === size ? styles.sizeActive : ''}`}
                  disabled={product.soldOut}
                >
                  {size}
                </button>
              ))}
            </div>

            <details className={styles.guide}>
              <summary>Size guide</summary>
              {sizeChart ? (
                <>
                  <div className={styles.tableWrapper}>
                    <table>
                      {sizeChart.caption ? <caption>{sizeChart.caption}</caption> : null}
                      <thead>
                        <tr>
                          <th scope="col">Measurement</th>
                          {sizeChart.sizes.map((size, index) => (
                            <th key={`${size}-${index}`} scope="col">
                              {size}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sizeChart.rows.map((row, rowIndex) => (
                          <tr key={`${row.label}-${rowIndex}`}>
                            <th scope="row">{row.label}</th>
                            {row.values.map((value, valueIndex) => (
                              <td key={valueIndex}>{value}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {/* The caption is printed verbatim above; the unit is stated on its own so
                      the measurements cannot be read in the wrong unit. */}
                  {sizeChart.unit ? <p>All measurements in {sizeChart.unit}.</p> : null}
                </>
              ) : (
                <>
                  <div className={styles.tableWrapper}>
                    <table>
                      <caption>Garment measurements in inches</caption>
                      <thead>
                        <tr>
                          <th scope="col">Measurement</th>
                          <th scope="col">Small</th>
                          <th scope="col">Medium</th>
                          <th scope="col">Large</th>
                        </tr>
                      </thead>
                      <tbody>
                        {SIZE_GUIDE_ROWS.map((row) => (
                          <tr key={row[0]}>
                            <th scope="row">{row[0]}</th>
                            <td>{row[1]}</td>
                            <td>{row[2]}</td>
                            <td>{row[3]}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p>Shirt length varies by design.</p>
                </>
              )}
            </details>
          </div>

          {/* Quantity and Add to Bag: every price and total still comes from the store. */}
          <div className={styles.purchase}>
            <div className={styles.quantityRow}>
              <span className={styles.quantityLabel}>Quantity</span>
              <div className={styles.quantityStepper}>
                <button
                  type="button"
                  className={styles.quantityButton}
                  onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                  disabled={quantity <= 1}
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span className={styles.quantityValue} aria-live="polite">
                  {quantity}
                </span>
                <button
                  type="button"
                  className={styles.quantityButton}
                  onClick={() => setQuantity((value) => Math.min(10, value + 1))}
                  disabled={quantity >= 10}
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
            </div>

            <button
              type="button"
              className={styles.addToBag}
              onClick={addToBag}
              disabled={product.soldOut || !chosenVariant || bagState.status === 'adding'}
              title={!chosenVariant ? 'Choose a size first' : undefined}
            >
              {bagState.status === 'adding'
                ? 'Adding…'
                : product.soldOut
                  ? 'Sold out'
                  : !chosenVariant
                    ? 'Choose a size'
                    : 'Add to bag'}
            </button>

            {bagState.status === 'added' ? (
              <p className={styles.addToBagMessage} role="status">
                {bagState.message}{' '}
                <Link href="/cart" className={styles.addToBagLink}>
                  View your bag
                </Link>
              </p>
            ) : null}
            {bagState.status === 'error' ? (
              <p className={styles.addToBagError} role="alert">
                {bagState.message}
              </p>
            ) : null}
          </div>

          {whatsappEnabled ? (
            <a
              href={whatsappUrl(
                `Hello Sufiyana Threads! I have a question about ${reference}. ${SITE_URL}${path}`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.whatsappAsk}
              onClick={() => trackContact('product_question_whatsapp')}
            >
              Ask about this piece on WhatsApp
            </a>
          ) : null}

          <div className={styles.trustStrip} role="list" aria-label="Sufiyana Threads promises">
            {TRUST.map((item) => (
              <div key={item.label} className={styles.trustFeature} role="listitem">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.45"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={styles.trustIcon}
                  aria-hidden="true"
                >
                  {item.icon}
                </svg>
                <span className={styles.trustLabel}>{item.label}</span>
              </div>
            ))}
          </div>

          <div className={styles.descGroup}>
            <h3 className={styles.descHeading}>Product Description</h3>
            <div className={styles.description}>
              <Markdown>{product.description}</Markdown>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.reviews}>
        <button
          type="button"
          className={styles.reviewsToggle}
          aria-expanded={reviewsOpen}
          aria-controls="customer-reviews-content"
          onClick={() => setReviewsOpen((open) => !open)}
        >
          <h2 className={styles.reviewsHeading}>Customer Reviews</h2>
          <span
            className={`${styles.reviewsChevron} ${reviewsOpen ? styles.reviewsChevronOpen : ''}`}
          >
            ⌄
          </span>
        </button>

        {reviewsOpen ? (
          <div id="customer-reviews-content" className={styles.reviewContent}>
            {/* The summary only exists when the review route reports a rating. */}
            {reviewScore != null && reviews.length > 0 ? (
              <div className={styles.reviewSummary}>
                <div className={styles.reviewScore}>
                  <span className={styles.scoreBig}>{reviewScore.toFixed(1)}</span>
                  <div className={styles.stars} aria-label={`${reviewScore} out of 5 stars`}>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <span
                        key={index}
                        className={
                          index < Math.round(reviewScore) ? styles.starFilled : styles.starEmpty
                        }
                      >
                        ★
                      </span>
                    ))}
                  </div>
                  <span className={styles.reviewCount}>
                    {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
                  </span>
                </div>
              </div>
            ) : null}

            <div className={styles.reviewList}>
              {reviews.length === 0 ? (
                <p className={styles.reviewNotice}>No written reviews for this piece yet.</p>
              ) : (
                <div className={reviewStyles.carousel} data-controls-placement="above">
                  <div
                    className={reviewStyles.track}
                    tabIndex={0}
                    aria-label="Customer review cards, scroll to see more"
                  >
                    {reviews.map((review) => (
                      <article key={review.id} className={reviewStyles.card}>
                        <div className={reviewStyles.copy}>
                          <span
                            className={reviewStyles.stars}
                            aria-label={`${review.rating} out of 5 stars`}
                          >
                            {'★★★★★'.slice(0, review.rating)}
                          </span>
                          <p className={reviewStyles.comment}>“{review.comment}”</p>
                          <p className={reviewStyles.byline}>
                            {review.author}
                            <span> · {review.date}</span>
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
