'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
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
 * add-to-cart control: a square plus box (hover or focus on pointer devices,
 * always visible on touch screens) that opens a size panel in the card and
 * adds the piece when a size is picked.
 */
const DEFAULT_SIZES = '(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 25vw';

/**
 * `variant="home"` is the redesigned home row card: square corners, a 3:4
 * photo, the square red "51% off" tag and the sale price before the struck
 * old price. The quick add behaviour and cart rules are the same on both.
 */
export default function ProductCard({
  product,
  priority = false,
  eager = false,
  variant = 'default',
  sizes = DEFAULT_SIZES,
}) {
  const isHome = variant === 'home';
  const [primaryLoaded, setPrimaryLoaded] = useState(false);
  const [secondaryLoaded, setSecondaryLoaded] = useState(false);
  const [secondaryRequested, setSecondaryRequested] = useState(false);
  const sizeChoices = cardSizeChoices(product);
  const [selectedSize, setSelectedSize] = useState(() => initialCardSize(product, sizeChoices));
  const [cartStatus, setCartStatus] = useState({ type: 'idle', message: '' });
  const [choicesOpen, setChoicesOpen] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const primaryRef = useRef(null);
  const secondaryRef = useRef(null);
  const actionsRef = useRef(null);
  const addButtonRef = useRef(null);
  const sizeListRef = useRef(null);
  const addedTimerRef = useRef(null);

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

  // Opening the panel moves focus to the first available size so keyboard and
  // touch shoppers land on the choice instead of the card behind it.
  useEffect(() => {
    if (!choicesOpen) return;
    const first = sizeListRef.current?.querySelector('button:not(:disabled)');
    first?.focus();
  }, [choicesOpen]);

  useEffect(() => () => window.clearTimeout(addedTimerRef.current), []);

  const closeChoices = useCallback(() => {
    setChoicesOpen(false);
    addButtonRef.current?.focus({ preventScroll: true });
  }, []);

  // The open panel stays put when the pointer leaves the card, so it closes only
  // on the box itself, Escape or a press outside the card controls.
  useEffect(() => {
    if (!choicesOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeChoices();
    };
    const onPointerDown = (event) => {
      if (actionsRef.current?.contains(event.target)) return;
      setChoicesOpen(false);
      // An outside press on empty space leaves focus on body; bring it back to the
      // box, but leave it on any control the press focused instead.
      window.setTimeout(() => {
        const active = document.activeElement;
        if (!active || active === document.body) {
          addButtonRef.current?.focus({ preventScroll: true });
        }
      }, 0);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [choicesOpen, closeChoices]);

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
  const buttonState = cardAddButtonState({
    product,
    choices: sizeChoices,
    selectedSize,
    status: cartStatus.type,
  });

  const buttonAriaLabel =
    buttonState.label === 'Add to cart'
      ? showSizeChoices
        ? `Add ${name} to cart, choose a size`
        : `Add ${name} to cart`
      : buttonState.label === 'Adding…'
        ? `Adding ${name} to cart`
        : `${name} ${buttonState.label.toLowerCase()}`;

  const boxAriaLabel = choicesOpen
    ? `Close sizes for ${name}`
    : justAdded
      ? `${name} added to your bag`
      : buttonAriaLabel;

  const addToCart = async (size = selectedSize) => {
    if (buttonState.disabled || cartStatus.type === 'adding') return;
    const chosenVariantId = variantIdForCardSize(sizeChoices, size);
    if (!chosenVariantId) {
      if (showSizeChoices) setChoicesOpen(true);
      setCartStatus({ type: 'hint', message: 'Choose a size.' });
      return;
    }

    setChoicesOpen(false);
    setSelectedSize(size);
    window.clearTimeout(addedTimerRef.current);
    setJustAdded(false);
    setCartStatus({ type: 'adding', message: '' });
    addButtonRef.current?.focus({ preventScroll: true });
    const result = await addCardItemToCart({
      variantId: chosenVariantId,
      addItem: addItemAction,
      openCart: () => window.dispatchEvent(new CustomEvent('cart:open')),
    });
    setCartStatus({ type: result.status, message: result.message });
    if (result.status === 'added') {
      setJustAdded(true);
      addedTimerRef.current = window.setTimeout(() => {
        setJustAdded(false);
        setCartStatus({ type: 'idle', message: '' });
      }, 1800);
      trackAddToCart({
        sku: product.sku,
        name: label,
        category: product.category,
        quantity: 1,
        unitPrice: metaUnitPrice,
      });
    }
  };

  const pressBox = () => {
    if (choicesOpen) {
      closeChoices();
      return;
    }
    if (showSizeChoices) {
      setChoicesOpen(true);
      return;
    }
    addToCart();
  };

  return (
    <article
      className={`${styles.card} ${isHome ? styles.homeCard : ''} ${secondaryImage && secondaryLoaded ? styles.secondaryReady : ''} ${availability ? styles.cardWithStatusBadge : ''}`}
      onPointerEnter={requestSecondary}
      onFocus={requestSecondary}
    >
      <div className={styles.imageWrap}>
        {/* A finger resting on a draggable photo or link picks it up instead of scrolling the page.
            Card and row photos opt out; the product page's main photos keep hold-to-save. */}
        <Link
          href={href}
          className={styles.mediaLink}
          aria-label={label}
          prefetch={false}
          draggable={false}
        >
          {product.thumbnail ? (
            <ResponsiveImage
              ref={primaryRef}
              draggable={false}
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
              draggable={false}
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
          ref={actionsRef}
          className={`${styles.cardActions} ${choicesOpen ? styles.cardActionsOpen : ''} ${justAdded ? styles.cardActionsAdded : ''} ${cartStatus.type === 'error' ? styles.cardActionsPinned : ''}`}
        >
          {showSizeChoices && choicesOpen ? (
            <div
              ref={sizeListRef}
              className={styles.sizePanel}
              role="group"
              aria-label={`Sizes for ${name}`}
            >
              <p className={styles.sizePanelTitle}>Choose a size</p>
              <div className={styles.sizeChoices}>
                {sizeChoices.map((choice) => (
                  <button
                    key={choice.size}
                    type="button"
                    className={`${styles.sizeChip} ${selectedSize === choice.size ? styles.sizeChipSelected : ''}`}
                    onClick={() => addToCart(choice.size)}
                    disabled={!choice.variantId || cartStatus.type === 'adding'}
                    aria-pressed={selectedSize === choice.size}
                    aria-label={`${choice.size}${choice.variantId ? '' : ' unavailable'}`}
                  >
                    {choice.size}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <button
            ref={addButtonRef}
            type="button"
            className={`${styles.addButton} ${choicesOpen ? styles.addButtonOpen : ''} ${justAdded ? styles.addButtonAdded : ''}`}
            onClick={pressBox}
            disabled={buttonState.disabled}
            aria-label={boxAriaLabel}
            aria-expanded={showSizeChoices ? choicesOpen : undefined}
            aria-busy={cartStatus.type === 'adding' || undefined}
          >
            <svg
              className={styles.addIcon}
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              {choicesOpen ? (
                <path
                  d="M6 6l12 12M18 6 6 18"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              ) : justAdded ? (
                <path
                  d="M5 12.5l4.2 4.2L19 7"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : (
                <path
                  d="M12 5v14M5 12h14"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              )}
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
