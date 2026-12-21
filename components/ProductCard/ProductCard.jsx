'use client';

import { useEffect, useRef, useState } from 'react';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import Link from 'next/link';
import { productLabel, productPath } from '@/lib/display';
import { formatPkr } from '@/lib/money';
import { NEUTRAL_BLUR } from '@/lib/blur';
import { addItemAction } from '@/lib/checkout/actions';
import {
  addCardItemToCart,
  cardAddButtonState,
  cardSizeChoices,
  initialCardSize,
  variantIdForCardSize,
} from '@/lib/card-cart';
import { effectiveUnitPrice } from '@/lib/meta/core';
import { trackAddToCart } from '@/lib/meta/client';
import styles from './ProductCard.module.css';

/**
 * Storefront product card: sale badge, sold-out / made-to-order state, hover
 * switch to the second image where the payload carries one, and the quick
 * add-to-cart control (hover or focus on pointer devices, always visible on
 * touch screens) with a size choice for multi-size pieces.
 */
const DEFAULT_SIZES = '(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 25vw';

/**
 * `variant="home"` is the redesigned home row card: square corners, a 3:4
 * photo, the square red "51% off" tag and the sale price before the struck
 * old price. The quick add behaviour and cart rules are the same on both.
 * `serifName` keeps that layout but draws the piece name in Cormorant with its
 * gold Urdu spelling, as the collection page shows it.
 */
export default function ProductCard({
  product,
  priority = false,
  eager = false,
  variant = 'default',
  sizes = DEFAULT_SIZES,
  serifName = false,
}) {
  const isHome = variant === 'home';
  const [primaryLoaded, setPrimaryLoaded] = useState(false);
  const [secondaryLoaded, setSecondaryLoaded] = useState(false);
  const [secondaryRequested, setSecondaryRequested] = useState(false);
  const sizeChoices = cardSizeChoices(product);
  const [selectedSize, setSelectedSize] = useState(() => initialCardSize(product, sizeChoices));
  const [cartStatus, setCartStatus] = useState({ type: 'idle', message: '' });
  const [choicesOpen, setChoicesOpen] = useState(false);
  const primaryRef = useRef(null);
  const secondaryRef = useRef(null);
  const sizeListRef = useRef(null);

  // A cached image can finish loading before hydration, so `onLoad` never fires.
  useEffect(() => {
    if (primaryRef.current?.complete) setPrimaryLoaded(true);
  }, []);

  const secondaryImage = product.images[1] ?? null;

  // The hover image is requested only on devices with a hover pointer, when the
  // card is first pointed at or focused; touch screens never fetch it.
  const requestSecondary = () => {
    if (!secondaryImage) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    setSecondaryRequested(true);
  };

  // Choosing by button moves focus to a size target first, which also opens the
  // size row on touch screens where it starts hidden.
  useEffect(() => {
    if (!choicesOpen) return;
    const first = sizeListRef.current?.querySelector('button:not(:disabled)');
    first?.focus();
  }, [choicesOpen]);

  const href = productPath(product);
  const name = product.name ?? product.title;
  const label = productLabel(product);
  const metaUnitPrice = effectiveUnitPrice(product.price, product.salePrice);
  const badge =
    product.discount != null
      ? isHome
        ? `${product.discount}% off`
        : `SALE \u00a0 ${product.discount}% OFF`
      : null;
  const availability = product.soldOut
    ? 'Sold out'
    : product.madeToOrder && product.stock <= 0
      ? 'Made to order'
      : null;
  const showSizeChoices = sizeChoices.length > 1 && !product.soldOut;
  const variantId = variantIdForCardSize(sizeChoices, selectedSize);
  const buttonState = cardAddButtonState({
    product,
    choices: sizeChoices,
    selectedSize,
    status: cartStatus.type,
  });

  const buttonAriaLabel =
    buttonState.label === 'Add to cart'
      ? `Add ${name} to cart`
      : buttonState.label === 'Adding…'
        ? `Adding ${name} to cart`
        : `${name} ${buttonState.label.toLowerCase()}`;

  const chooseSize = (size) => {
    setSelectedSize(size);
    setCartStatus((current) =>
      current.type === 'idle' || current.type === 'adding'
        ? current
        : { type: 'idle', message: '' },
    );
  };

  const addToCart = async () => {
    if (buttonState.disabled || cartStatus.type === 'adding') return;
    if (!variantId) {
      setChoicesOpen(true);
      setCartStatus({ type: 'hint', message: 'Choose a size.' });
      return;
    }

    setCartStatus({ type: 'adding', message: '' });
    const result = await addCardItemToCart({
      variantId,
      addItem: addItemAction,
      openCart: () => window.dispatchEvent(new CustomEvent('cart:open')),
    });
    setCartStatus({ type: result.status, message: result.message });
    if (result.status === 'added') {
      trackAddToCart({
        sku: product.sku,
        name: label,
        category: product.category,
        quantity: 1,
        unitPrice: metaUnitPrice,
      });
    }
  };

  return (
    <article
      className={`${styles.card} ${isHome ? styles.homeCard : ''} ${serifName ? styles.homeSerifName : ''} ${secondaryImage && secondaryLoaded ? styles.secondaryReady : ''} ${availability ? styles.cardWithStatusBadge : ''}`}
      onPointerEnter={requestSecondary}
      onFocus={requestSecondary}
    >
      <div className={styles.imageWrap}>
        <Link href={href} className={styles.mediaLink} aria-label={label} prefetch={false}>
          {product.thumbnail ? (
            <ResponsiveImage
              ref={primaryRef}
              src={product.thumbnail}
              alt={label}
              fill
              sizes={sizes}
              className={`${styles.image} ${styles.imagePrimary} ${primaryLoaded ? styles.imageLoaded : ''}`}
              onLoad={() => setPrimaryLoaded(true)}
              blurDataURL={NEUTRAL_BLUR}
              // Only the first card of a collection grid is prioritised; the
              // second card is eager at auto priority, and everything below
              // the fold stays lazy.
              preload={priority}
              loading={priority || eager ? 'eager' : 'lazy'}
              fetchPriority={priority ? 'high' : 'auto'}
            />
          ) : null}
          {secondaryImage && secondaryRequested ? (
            <ResponsiveImage
              ref={secondaryRef}
              src={secondaryImage}
              alt=""
              fill
              sizes={sizes}
              aria-hidden="true"
              className={`${styles.image} ${styles.imageSecondary} ${secondaryLoaded ? styles.imageLoaded : ''}`}
              loading="eager"
              fetchPriority="auto"
              onLoad={() => setSecondaryLoaded(true)}
            />
          ) : null}
          {badge ? <span className={styles.saleBadge}>{badge}</span> : null}
          {availability ? <span className={styles.customOrderBadge}>{availability}</span> : null}
        </Link>

        <div
          className={`${styles.cardActions} ${cartStatus.type === 'error' ? styles.cardActionsPinned : ''}`}
        >
          {showSizeChoices ? (
            <div
              ref={sizeListRef}
              className={`${styles.sizeChoices} ${choicesOpen ? styles.sizeChoicesOpen : ''}`}
              role="group"
              aria-label={`Sizes for ${name}`}
            >
              {sizeChoices.map((choice) => (
                <button
                  key={choice.size}
                  type="button"
                  className={`${styles.sizeChip} ${selectedSize === choice.size ? styles.sizeChipSelected : ''}`}
                  onClick={() => chooseSize(choice.size)}
                  disabled={!choice.variantId || cartStatus.type === 'adding'}
                  aria-pressed={selectedSize === choice.size}
                  aria-label={`${choice.size}${choice.variantId ? '' : ' unavailable'}`}
                >
                  {choice.size}
                </button>
              ))}
            </div>
          ) : null}

          <button
            type="button"
            className={styles.addButton}
            onClick={addToCart}
            disabled={buttonState.disabled}
            aria-label={buttonAriaLabel}
            aria-busy={cartStatus.type === 'adding' || undefined}
          >
            <svg
              className={styles.addIcon}
              viewBox="0 0 64 64"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M20 21.3h2.4l3.3 13.9q.35 1.2 1.6 1.2h11.7q1.25 0 1.6-1.15l3.8-9.15H23.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="29.05" cy="41.1" r="2.25" fill="currentColor" />
              <circle cx="39.63" cy="41.1" r="2.25" fill="currentColor" />
              <circle cx="44.8" cy="17.75" r="8.9" fill="currentColor" />
              <path d="M40.9 17.75h7.8M44.8 13.85v7.8" stroke="#fff" strokeWidth="2" />
            </svg>
          </button>

          {cartStatus.message ? (
            <p
              className={`${styles.cartMessage} ${
                cartStatus.type === 'error'
                  ? styles.cartError
                  : cartStatus.type === 'hint'
                    ? styles.cartHint
                    : styles.cartSuccess
              }`}
              role={cartStatus.type === 'error' ? 'alert' : 'status'}
            >
              {cartStatus.message}
            </p>
          ) : null}
        </div>
      </div>

      <Link href={href} className={styles.cardLink} prefetch={false}>
        <div className={styles.info}>
          <div className={styles.nameRow}>
            <h3 className={styles.name}>{name}</h3>
            {product.urdu ? (
              <span className={styles.urdu} lang="ur" dir="rtl">
                {product.urdu}
              </span>
            ) : null}
          </div>
          {product.subtitle ? <p className={styles.subtitle}>{product.subtitle}</p> : null}
          <p className={styles.price}>
            {product.onSale ? (
              isHome ? (
                <>
                  <span className={styles.salePrice}>{formatPkr(product.salePrice)}</span>
                  <span className={styles.oldPrice}>{formatPkr(product.price)}</span>
                </>
              ) : (
                <>
                  <span className={styles.oldPrice}>{formatPkr(product.price)}</span>{' '}
                  <span className={styles.salePrice}>{formatPkr(product.salePrice)}</span>
                </>
              )
            ) : (
              formatPkr(product.price)
            )}
          </p>
        </div>
      </Link>
    </article>
  );
}
