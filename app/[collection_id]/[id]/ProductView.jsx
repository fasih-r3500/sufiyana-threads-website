'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import ProductCard from '@/components/ProductCard/ProductCard';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import { collectionPath, productLabel, productPath, productReference } from '@/lib/display';
import { formatPkr } from '@/lib/money';
import { SITE_URL } from '@/lib/site';
import { whatsappEnabled, whatsappUrl } from '@/lib/whatsapp';
import { addItemAction } from '@/lib/checkout/actions';
import { useMarketingConsent } from '@/components/MarketingConsent/useMarketingConsent';
import { effectiveUnitPrice } from '@/lib/meta/core';
import { trackAddToCart, trackContact, trackViewContent } from '@/lib/meta/client';
import { MOBILE_MEDIA_QUERY, chooseVideoSource } from '@/lib/video-source';
import {
  DESCRIPTION_INIT_SCRIPT,
  DESCRIPTION_ROW_ID,
  deliveryAndPayment,
  deliverySummary,
  descriptionParagraphs,
  disclaimerLines,
  gallerySlides,
  garmentLines,
  isDupattaOnly,
  isMadeToOrderPiece,
  productPrice,
  productVideo,
  descriptionStorage,
  readDescriptionOpen,
  stockLabel,
  videoMimeType,
  writeDescriptionOpen,
} from '@/lib/product-page';
import styles from './ProductDetail.module.css';

const GALLERY_SIZES = '(max-width: 767px) 100vw, (min-width: 1280px) 410px, 33vw';
const USUAL_PHOTO_RATIO = 2 / 3;
const MORE_CARD_SIZES =
  '(max-width: 767px) calc(50vw - 22px), (min-width: 1280px) 286px, calc((100vw - 136px) / 4)';
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const STEPS = [
  { title: 'You order', detail: 'Today' },
  { title: 'Embroidered by hand', detail: '2 to 3 weeks' },
  { title: 'Sent to you', detail: 'We email you when it ships' },
];

const SIZE_GUIDE_ROWS = [
  ['Chest', '20', '22', '24'],
  ['Waist', '19', '21', '23'],
  ['Hip', '23', '24', '25'],
  ['Shoulder', '15', '15.5', '16'],
  ['Daman', '25', '26', '27'],
  ['Sleeves', '22', '22', '22'],
  ['Trouser length', '38', '39', '40'],
];

function MadeForYouSteps() {
  return (
    <section className={styles.madeForYou} aria-labelledby="made-for-you-heading">
      <h3 id="made-for-you-heading" className={styles.madeHeading}>
        Made for you
      </h3>
      <p className={styles.madeLead}>This piece is embroidered after you order it.</p>
      <ol className={styles.timeline}>
        {STEPS.map((step) => (
          <li key={step.title} className={styles.timelineStep}>
            <span className={styles.timelineDot} aria-hidden="true" />
            <b>{step.title}</b>
            <span>{step.detail}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function ProductView({
  product,
  photoRatios = [],
  reviews = [],
  rating = null,
  moreProducts = [],
  craft = null,
}) {
  const consent = useMarketingConsent();
  const images = product.images.length > 0 ? product.images : ['/suit.png'];
  const name = product.name ?? product.title;
  const label = productLabel(product);
  const reference = productReference(product);
  const path = productPath(product);
  const collectionName =
    product.collectionDisplayName || product.collectionName || product.collectionId || 'Shop';
  const metaSku = product.sku;
  const metaCategory = product.category;
  const metaUnitPrice = effectiveUnitPrice(product.price, product.salePrice);

  const video = productVideo(product);
  const slides = gallerySlides(images, video);
  const videoIndex = slides.findIndex((slide) => slide.type === 'video');
  const garmentDetailLines = garmentLines({
    details: product.garmentDetails,
    productType: product.productType,
  });
  const paragraphs = descriptionParagraphs(product.description);
  const madeToOrder = isMadeToOrderPiece(product);
  const price = productPrice(product);
  const deliveryCopy = deliveryAndPayment({ price, madeToOrder });
  const deliveryRowSummary = deliverySummary(price);
  const disclaimers = disclaimerLines({ dupattaOnly: isDupattaOnly(product) });
  const sizeChart = product.sizeChart ?? null;

  const [selectedSize, setSelectedSize] = useState(
    product.sizes.length === 1 ? product.sizes[0] : null,
  );
  const [bagState, setBagState] = useState({ status: 'idle', message: '' });
  const [descOpen, setDescOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [loadedRatios, setLoadedRatios] = useState({});
  const [videoMode, setVideoMode] = useState('cover');
  const [videoSrc, setVideoSrc] = useState(null);
  const [videoMuted, setVideoMuted] = useState(true);
  const descRowRef = useRef(null);
  const trackRef = useRef(null);
  const videoRef = useRef(null);

  useEffect(() => {
    if (consent !== 'accepted' || !metaSku) return;
    trackViewContent({
      sku: metaSku,
      name: label,
      category: metaCategory,
      unitPrice: metaUnitPrice,
    });
  }, [consent, metaSku, label, metaCategory, metaUnitPrice]);

  // The saved Description choice is already on the row from the inline script;
  // this keeps React's state and the attribute aligned before paint too.
  useIsomorphicLayoutEffect(() => {
    const open = readDescriptionOpen(descriptionStorage(window));
    setDescOpen(open);
    descRowRef.current?.setAttribute('data-open', open ? 'true' : 'false');
  }, []);

  useEffect(() => {
    if (videoMode !== 'playing' || !videoSrc) return;
    const node = videoRef.current;
    if (!node) return;
    node.muted = true;
    const attempt = node.play();
    if (attempt?.catch) attempt.catch(() => {});
  }, [videoMode, videoSrc]);

  const chosenVariant =
    product.sizeVariants?.find((entry) => entry.size === selectedSize) ??
    (product.sizeVariants?.length === 1 ? product.sizeVariants[0] : null);

  const reviewCount = rating?.count ?? reviews.length;
  const reviewScore =
    rating?.average ??
    (reviews.length
      ? reviews.reduce((sum, review) => sum + (Number(review.rating) || 0), 0) / reviews.length
      : null);

  const askHref = whatsappEnabled
    ? whatsappUrl(
        `Hello Sufiyana Threads! I have a question about ${reference}. ${SITE_URL}${path}`,
      )
    : null;
  const discussHref = whatsappEnabled
    ? whatsappUrl(
        `Hello Sufiyana Threads! I'm interested in a custom order of ${reference}. ${SITE_URL}${path}`,
      )
    : null;

  const addToBag = async () => {
    if (product.soldOut || bagState.status === 'adding') return;
    if (!chosenVariant) {
      setBagState({ status: 'hint', message: 'Choose a size first.' });
      return;
    }
    setBagState({ status: 'adding', message: '' });
    const result = await addItemAction({
      variantId: chosenVariant.variantId,
      quantity: 1,
    });
    if (!result.ok) {
      setBagState({ status: 'error', message: result.error });
      return;
    }
    setBagState({ status: 'added', message: 'Added to your bag.' });
    trackAddToCart({
      sku: metaSku,
      name: label,
      category: metaCategory,
      quantity: 1,
      unitPrice: metaUnitPrice,
    });
    window.dispatchEvent(new CustomEvent('cart:open'));
  };

  const toggleDescription = () => {
    const next = !descOpen;
    setDescOpen(next);
    writeDescriptionOpen(descriptionStorage(window), next);
    descRowRef.current?.setAttribute('data-open', next ? 'true' : 'false');
  };

  const handleTrackScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    const index = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    setActiveSlide(Math.max(0, Math.min(slides.length - 1, index)));
  };

  const measuredRatio = (value) =>
    typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
  const slideRatioFor = (slide, index) => {
    if (slide.type === 'video') {
      // Server ratios cover product.images in order, with the video poster last when present.
      if (videoMode === 'playing' && videoSrc) {
        return (
          measuredRatio(loadedRatios[videoSrc]) ??
          measuredRatio(photoRatios[images.length]) ??
          measuredRatio(loadedRatios[video?.poster]) ??
          null
        );
      }
      return (
        measuredRatio(photoRatios[images.length]) ??
        measuredRatio(loadedRatios[video?.poster]) ??
        null
      );
    }
    return (
      measuredRatio(photoRatios[slide.index]) ??
      measuredRatio(loadedRatios[slide.src]) ??
      null
    );
  };
  const slideRatios = slides.map((slide, index) => slideRatioFor(slide, index));
  const frameRatio = slideRatios[activeSlide] ?? USUAL_PHOTO_RATIO;

  const rememberRatio = (src, node) => {
    const width = node?.naturalWidth || node?.videoWidth;
    const height = node?.naturalHeight || node?.videoHeight;
    if (!src || !width || !height) return;
    const ratio = width / height;
    setLoadedRatios((previous) =>
      previous[src] && Math.abs(previous[src] - ratio) < 0.0001
        ? previous
        : { ...previous, [src]: ratio },
    );
  };

  // An eager or cached image can finish before hydration, so onLoad never fires.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    track.querySelectorAll('img').forEach((img) => {
      if (img.complete) rememberRatio(img.getAttribute('src'), img);
    });
  }, []);

  const jumpToVideo = () => {
    const track = trackRef.current;
    const slide = track?.querySelector('[data-video-slide]');
    if (!track || !slide) return;
    track.scrollTo({ left: slide.offsetLeft, behavior: 'smooth' });
  };

  const startVideo = () => {
    if (!video) return;
    if (video.embedUrl) {
      setVideoMode('embed');
      return;
    }
    const probe = videoRef.current ?? document.createElement('video');
    const chosen = chooseVideoSource([{ src: video.url, type: videoMimeType(video.url) }], {
      mobile: window.matchMedia(MOBILE_MEDIA_QUERY).matches,
      canPlayType: (type) => {
        try {
          return probe.canPlayType(type) !== '';
        } catch {
          return false;
        }
      },
    });
    if (!chosen) {
      setVideoMode('unavailable');
      return;
    }
    setVideoSrc(chosen.src);
    setVideoMode('playing');
  };

  const toggleMute = () => {
    const node = videoRef.current;
    if (!node) return;
    node.muted = !node.muted;
    setVideoMuted(node.muted);
  };

  const sizeButtons = product.sizes.map((size) => (
    <button
      key={size}
      type="button"
      onClick={() => setSelectedSize(size)}
      className={`${styles.sizeButton} ${selectedSize === size ? styles.sizeButtonActive : ''}`}
      disabled={product.soldOut}
      aria-pressed={selectedSize === size}
    >
      {size}
    </button>
  ));

  const priceNode = product.onSale ? (
    <>
      <span className={styles.salePrice}>{formatPkr(product.salePrice)}</span>
      <span className={styles.oldPrice}>{formatPkr(product.price)}</span>
    </>
  ) : (
    formatPkr(product.price)
  );

  const addButton = (
    <button
      type="button"
      className={styles.primaryButton}
      onClick={addToBag}
      disabled={product.soldOut || bagState.status === 'adding'}
      aria-busy={bagState.status === 'adding' || undefined}
    >
      {bagState.status === 'adding'
        ? 'Adding…'
        : product.soldOut
          ? 'Sold out'
          : 'Add to bag'}
    </button>
  );

  const orderButton = (
    <button
      type="button"
      className={styles.primaryButton}
      onClick={addToBag}
      disabled={bagState.status === 'adding'}
      aria-busy={bagState.status === 'adding' || undefined}
    >
      {bagState.status === 'adding' ? 'Adding…' : 'Order, made for you'}
    </button>
  );

  const discussButton = discussHref ? (
    <a
      href={discussHref}
      target="_blank"
      rel="noopener noreferrer"
      className={styles.secondaryButton}
      onClick={() => trackContact('product_custom_order_whatsapp')}
    >
      Discuss on WhatsApp
    </a>
  ) : null;

  const videoSlide = () => {
    if (!video) return null;
    return (
      <div
        key="video-slide"
        className={`${styles.slide} ${styles.videoSlide}`}
        style={{ '--slide-ratio': slideRatios[videoIndex] ?? USUAL_PHOTO_RATIO }}
        data-video-slide
      >
        {videoMode === 'cover' ? (
          <>
            <ResponsiveImage
              src={video.poster}
              alt={`${name} product video cover`}
              fill
              sizes={GALLERY_SIZES}
              className={styles.slideImage}
              loading="eager"
              fetchPriority="high"
              onLoad={(event) => rememberRatio(video.poster, event.currentTarget)}
            />
            <button
              type="button"
              className={styles.videoOverlay}
              onClick={startVideo}
              aria-label={`Play ${name} product video, sound off`}
            >
              <span className={styles.videoPlayCircle}>
                <PlayIcon />
              </span>
              <span className={styles.videoPlayLabel}>Tap to play, sound off</span>
            </button>
          </>
        ) : null}
        {videoMode === 'playing' ? (
          <>
            <video
              ref={videoRef}
              className={styles.videoPlayer}
              src={videoSrc ?? undefined}
              poster={video.poster}
              controls
              playsInline
              muted
              preload="metadata"
              onLoadedMetadata={(event) => rememberRatio(videoSrc, event.currentTarget)}
              onVolumeChange={(event) => setVideoMuted(event.currentTarget.muted)}
              aria-label={`${name} product video`}
            />
            <button type="button" className={styles.unmuteButton} onClick={toggleMute}>
              {videoMuted ? 'Unmute' : 'Mute'}
            </button>
          </>
        ) : null}
        {videoMode === 'embed' ? (
          <iframe
            className={styles.videoPlayer}
            src={video.embedUrl}
            title={`${name} product video`}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : null}
        {videoMode === 'unavailable' ? (
          <p className={styles.videoUnavailable}>This video cannot play in this browser.</p>
        ) : null}
      </div>
    );
  };

  return (
    <div className={styles.page} data-product-page>
      <div className={styles.top}>
        <div className={styles.gallery}>
          <div
            ref={trackRef}
            className={styles.track}
            style={{ '--frame-ratio': frameRatio }}
            onScroll={handleTrackScroll}
            tabIndex={0}
            aria-label={`${name} photos, swipe to see more`}
          >
            {slides.map((slide, index) => {
              if (slide.type === 'video') return videoSlide();
              return (
                <div
                  key={`${slide.src}-${index}`}
                  className={styles.slide}
                  style={{ '--slide-ratio': slideRatios[index] ?? USUAL_PHOTO_RATIO }}
                >
                  <ResponsiveImage
                    src={slide.src}
                    alt={`${name} ${slide.index + 1}`}
                    // Stops the drag only: the hold-to-save menu follows -webkit-touch-callout, left on here.
                    draggable={false}
                    fill
                    sizes={GALLERY_SIZES}
                    className={styles.slideImage}
                    preload={slide.index === 0}
                    loading={slide.index === 0 ? 'eager' : 'lazy'}
                    fetchPriority={slide.index === 0 ? 'high' : 'auto'}
                    onLoad={(event) => rememberRatio(slide.src, event.currentTarget)}
                  />
                  {slide.index === 0 && video && activeSlide !== videoIndex ? (
                    <button type="button" className={styles.videoChip} onClick={jumpToVideo}>
                      <PlayIcon />
                      Video
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
          <span className={styles.count} aria-live="polite">
            {activeSlide + 1} / {slides.length}
          </span>
        </div>

        {madeToOrder ? <MadeForYouSteps /> : null}

        <section className={styles.tile} aria-label={`About ${name}`}>
          <div className={styles.tileIntro}>
            <p className={styles.eyebrow}>
              <Link href={collectionPath(product)} className={styles.collectionLink} prefetch={false}>
                {collectionName}
              </Link>
              {product.isNewArrival ? <span className={styles.newArrival}>New arrival</span> : null}
            </p>
            <div className={styles.nameRow}>
              <h1 className={styles.name}>{name}</h1>
              {product.urdu ? (
                <span className={styles.urdu} lang="ur" dir="rtl">
                  {product.urdu}
                </span>
              ) : null}
            </div>
            {product.subtitle ? <p className={styles.subtitle}>{product.subtitle}</p> : null}
          </div>

          <div className={styles.tileRows}>
            {garmentDetailLines.length > 0 ? (
              <div className={`${styles.row} ${styles.rowFixed}`}>
                <p className={styles.rowHeading}>
                  <span>Fabric and embroidery</span>
                </p>
                <div className={styles.rowBody}>
                  <dl className={styles.facts}>
                    {garmentDetailLines.map((line) => (
                      <div key={line.label}>
                        <dt>{line.label}</dt>
                        <dd>{line.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            ) : null}

            {paragraphs.length > 0 ? (
              <div id={DESCRIPTION_ROW_ID} ref={descRowRef} className={`${styles.row} ${styles.descRow}`}>
                <button
                  type="button"
                  className={styles.rowToggle}
                  aria-expanded={descOpen}
                  aria-controls="product-description-body"
                  onClick={toggleDescription}
                >
                  <span>Description</span>
                  <span className={styles.rowIcon} aria-hidden="true" />
                </button>
                <div id="product-description-body" className={styles.rowBody}>
                  {paragraphs.map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}
                </div>
              </div>
            ) : null}

            {product.sizeGuideHidden ? null : (
              <div className={`${styles.row} ${sizeGuideOpen ? styles.rowOpen : ''}`}>
                <button
                  type="button"
                  className={styles.rowToggle}
                  aria-expanded={sizeGuideOpen}
                  aria-controls="product-size-guide-body"
                  onClick={() => setSizeGuideOpen((open) => !open)}
                >
                  <span>Size guide</span>
                  <span className={styles.rowIcon} aria-hidden="true" />
                </button>
                <div id="product-size-guide-body" className={styles.rowBody}>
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
                      {sizeChart.unit ? (
                        <p className={styles.tableNote}>All measurements in {sizeChart.unit}.</p>
                      ) : null}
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
                      <p className={styles.tableNote}>Shirt length varies by design.</p>
                    </>
                  )}
                </div>
              </div>
            )}

            <div className={`${styles.row} ${deliveryOpen ? styles.rowOpen : ''}`}>
              <button
                type="button"
                className={styles.rowToggle}
                aria-expanded={deliveryOpen}
                aria-controls="product-delivery-body"
                onClick={() => setDeliveryOpen((open) => !open)}
              >
                <span>
                  Delivery and payment
                  <small className={styles.rowSummary}>{deliveryRowSummary}</small>
                </span>
                <span className={styles.rowIcon} aria-hidden="true" />
              </button>
              <div id="product-delivery-body" className={styles.rowBody}>
                <div className={styles.deliveryGroup}>
                  <h3>Delivery</h3>
                  <dl className={styles.deliveryList}>
                    {deliveryCopy.delivery.map((entry) => (
                      <div key={entry.term}>
                        <dt>{entry.term}</dt>
                        <dd>{entry.detail}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className={styles.deliveryGroup}>
                  <h3>Payment</h3>
                  <dl className={styles.deliveryList}>
                    {deliveryCopy.payment.map((entry) => (
                      <div key={entry.term}>
                        <dt>{entry.term}</dt>
                        <dd>{entry.detail}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className={styles.note}>{deliveryCopy.note}</p>
                </div>
              </div>
            </div>
          </div>

          <div className={styles.tileFoot}>
            {askHref ? (
              <a
                href={askHref}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.whatsappAsk}
                onClick={() => trackContact('product_question_whatsapp')}
              >
                Ask about this piece on WhatsApp
              </a>
            ) : null}
            {!product.codeBasedTitle ? <p className={styles.code}>Code {product.sku}</p> : null}
          </div>
        </section>
      </div>

      <script dangerouslySetInnerHTML={{ __html: DESCRIPTION_INIT_SCRIPT }} />

      <div className={styles.sections}>
        <section className={styles.section} aria-labelledby="product-disclaimer-heading">
          <h2 id="product-disclaimer-heading" className={styles.sectionHeading}>
            Disclaimer
          </h2>
          <ul className={styles.disclaimerList}>
            {disclaimers.map((line) => (
              <li key={line}>
                <span className={styles.tick} aria-hidden="true">
                  <CheckIcon />
                </span>
                {line}
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.section} aria-labelledby="product-reviews-heading">
          <h2 id="product-reviews-heading" className={styles.sectionHeading}>
            Customer reviews
          </h2>
          {reviews.length > 0 ? (
            <>
              {reviewScore != null ? (
                <p className={styles.reviewScore}>
                  <b>{reviewScore.toFixed(1)}</b>
                  <span
                    className={styles.reviewStars}
                    aria-label={`${reviewScore} out of 5 stars`}
                  >
                    {'★★★★★'.slice(0, Math.round(reviewScore))}
                  </span>
                  <span>
                    {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
                  </span>
                </p>
              ) : null}
              <div className={styles.reviewList} data-count={reviews.length}>
                {reviews.map((review) => (
                  <article key={review.id} className={styles.reviewCard}>
                    <span
                      className={styles.reviewStars}
                      aria-label={`${review.rating} out of 5 stars`}
                    >
                      {'★★★★★'.slice(0, review.rating)}
                    </span>
                    <p className={styles.reviewQuote}>{`\u201c${review.comment}\u201d`}</p>
                    <p className={styles.reviewBy}>
                      {review.author}
                      {review.date ? ` · ${review.date}` : ''}
                    </p>
                  </article>
                ))}
              </div>
            </>
          ) : (
            <p className={styles.reviewEmpty}>No reviews for {name} yet.</p>
          )}
        </section>

        {moreProducts.length > 0 ? (
          <section className={styles.section} aria-labelledby="more-from-heading">
            <div className={styles.moreHeader}>
              <h2 id="more-from-heading" className={styles.sectionHeading}>
                More from {collectionName}
              </h2>
              <Link href={collectionPath(product)} className={styles.viewAll} prefetch={false}>
                View all
              </Link>
            </div>
            <div className={styles.moreGrid}>
              {moreProducts.map((item) => (
                <ProductCard
                  key={item.sku}
                  product={item}
                  variant="home"
                  sizes={MORE_CARD_SIZES}
                />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <div className={styles.craftWrap}>{craft}</div>

      <div className={styles.bar} data-product-bar>
        <div className={styles.barInner}>
          <div className={styles.barPhone}>
            <div className={styles.barPhoneTop}>
              <div className={styles.barNameRow}>
                <span className={styles.barName}>{name}</span>
                {product.urdu ? (
                  <span className={styles.barUrdu} lang="ur" dir="rtl">
                    {product.urdu}
                  </span>
                ) : null}
              </div>
              <span className={styles.barPrice}>{priceNode}</span>
            </div>
            {madeToOrder ? (
              <>
                {product.sizes.length > 1 ? (
                  <div className={styles.barSizes}>{sizeButtons}</div>
                ) : null}
                <div className={styles.twoButtons}>
                  {orderButton}
                  {discussButton}
                </div>
              </>
            ) : (
              <div className={styles.barPhoneBottom}>
                <div className={styles.barSizes}>{sizeButtons}</div>
                {addButton}
              </div>
            )}
          </div>

          <div className={styles.barDesktop}>
            <div className={styles.barThumb}>
              <ResponsiveImage
                src={images[0]}
                alt=""
                fill
                sizes="46px"
                className={styles.barThumbImage}
              />
            </div>
            <div className={styles.barWho}>
              <div className={styles.barNameRow}>
                <span className={styles.barName}>{name}</span>
                {product.urdu ? (
                  <span className={styles.barUrdu} lang="ur" dir="rtl">
                    {product.urdu}
                  </span>
                ) : null}
              </div>
              {product.subtitle ? <p className={styles.barSub}>{product.subtitle}</p> : null}
            </div>
            <div className={styles.barSizes}>
              {product.sizes.length > 1 ? (
                sizeButtons
              ) : (
                <span className={styles.barSizeText}>
                  Size <b>{product.sizes[0] ?? ''}</b>
                </span>
              )}
            </div>
            <div className={styles.barPriceBlock}>
              <span className={styles.barPrice}>{priceNode}</span>
              <span className={styles.barStock}>{stockLabel(product)}</span>
            </div>
            <div className={styles.barAction}>
              {madeToOrder ? (
                <div className={styles.twoButtons}>
                  {orderButton}
                  {discussButton}
                </div>
              ) : (
                addButton
              )}
            </div>
          </div>
        </div>
        {bagState.status !== 'idle' && bagState.message ? (
          <p
            className={`${styles.barMessage} ${bagState.status === 'error' ? styles.barMessageError : ''}`}
            role={bagState.status === 'error' ? 'alert' : 'status'}
          >
            {bagState.message}
            {bagState.status === 'added' ? (
              <>
                {' '}
                <Link href="/cart" className={styles.barMessageLink}>
                  View your bag
                </Link>
              </>
            ) : null}
          </p>
        ) : null}
      </div>
    </div>
  );
}
