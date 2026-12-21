'use client';

import { useCallback, useEffect, useState } from 'react';
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import Link from 'next/link';
import {
  getCartDrawerAction,
  removeItemAction,
  updateQuantityAction,
} from '@/lib/checkout/actions';
import { formatMoney } from '@/lib/money';
import styles from './CartDrawer.module.css';

function formDataFor(values) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, String(value));
  return data;
}

/**
 * The bag drawer, opened from the header or after "Add to bag".
 *
 * It reads the same server cart as the cart page (one HttpOnly cookie, one
 * source of truth), so it survives a reload and never shows a price the store
 * did not return. Quantity changes go through Server Actions; the updated cart
 * the store returns is what is rendered.
 */
export default function CartDrawer({ open, onClose }) {
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    // Deferred a tick so opening the drawer never sets state synchronously from
    // the effect that triggered the read.
    await Promise.resolve();
    setLoading(true);
    const result = await getCartDrawerAction();
    if (result.ok) {
      setCart(result.cart);
      setError('');
    } else {
      setError(result.error || 'We could not read your bag just now.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    // Read on the next tick: the drawer opens first, then the cart arrives.
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, [open, load]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  const applyResult = (result) => {
    if (result.ok) {
      setCart(result.cart);
      setError('');
    } else {
      setError(result.error || 'We could not update your bag just now.');
    }
  };

  const mutate = async (action, values) => {
    if (busy) return;
    setBusy(true);
    try {
      applyResult(await action(formDataFor(values)));
    } finally {
      setBusy(false);
    }
  };

  const changeQuantity = (item, quantity) => {
    if (quantity <= 0) return mutate(removeItemAction, { lineId: item.id });
    return mutate(updateQuantityAction, { lineId: item.id, quantity });
  };

  const count = cart?.itemCount ?? 0;

  return (
    <>
      <div
        className={`${styles.overlay} ${open ? styles.overlayOpen : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`${styles.drawer} ${open ? styles.drawerOpen : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Your bag"
        aria-hidden={!open}
      >
        <div className={styles.header}>
          <h2 className={styles.title}>
            Your bag
            {count > 0 ? <span className={styles.count}>{count}</span> : null}
          </h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close bag">
            ×
          </button>
        </div>

        <div className={styles.body}>
          {loading ? (
            <p className={styles.notice} role="status">
              Opening your bag…
            </p>
          ) : null}

          {!loading && error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}

          {!loading && !cart?.hasItems ? (
            <div className={styles.empty}>
              <p className={styles.notice}>Your bag is empty.</p>
              <Link href="/shop" className={styles.primaryLink} onClick={onClose} prefetch={false}>
                Browse the shop
              </Link>
            </div>
          ) : null}

          {!loading && cart?.hasItems ? (
            <>
              <ul className={styles.items}>
                {cart.items.map((item) => (
                  <li key={item.id} className={styles.item}>
                    <div className={styles.thumb}>
                      {item.thumbnail ? (
                        <ResponsiveImage
                          src={item.thumbnail}
                          alt={item.title}
                          fill
                          sizes="72px"
                          className={styles.thumbImg}
                        />
                      ) : null}
                    </div>

                    <div className={styles.itemBody}>
                      <div className={styles.itemTop}>
                        <div>
                          <p className={styles.itemTitle}>{item.title}</p>
                          {item.productSubtitle ? (
                            <p className={styles.itemSubtitle}>{item.productSubtitle}</p>
                          ) : null}
                          {item.size ? <p className={styles.itemMeta}>Size {item.size}</p> : null}
                        </div>
                        {item.lineTotal != null ? (
                          <span className={styles.itemTotal}>
                            {formatMoney(item.lineTotal, cart.currencyCode)}
                          </span>
                        ) : null}
                      </div>

                      <div className={styles.itemControls}>
                        <div className={styles.stepper}>
                          <button
                            type="button"
                            className={styles.stepButton}
                            onClick={() => changeQuantity(item, item.quantity - 1)}
                            disabled={busy}
                            aria-label={`Remove one ${item.title}`}
                          >
                            −
                          </button>
                          <span className={styles.stepValue} aria-live="polite">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            className={styles.stepButton}
                            onClick={() => changeQuantity(item, item.quantity + 1)}
                            disabled={busy}
                            aria-label={`Add one ${item.title}`}
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          className={styles.remove}
                          onClick={() => mutate(removeItemAction, { lineId: item.id })}
                          disabled={busy}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className={styles.summary}>
                <div className={styles.summaryRow}>
                  <span>Subtotal</span>
                  <span>
                    {cart.itemTotal != null
                      ? formatMoney(cart.itemTotal, cart.currencyCode)
                      : '—'}
                  </span>
                </div>
                <div className={styles.summaryRow}>
                  <span>Delivery</span>
                  <span>
                    {cart.shipping
                      ? cart.shippingTotal === 0
                        ? 'Free'
                        : formatMoney(cart.shippingTotal, cart.currencyCode)
                      : 'Chosen at checkout'}
                  </span>
                </div>
                <div className={`${styles.summaryRow} ${styles.totalRow}`}>
                  <span>Total</span>
                  <span>{cart.total != null ? formatMoney(cart.total, cart.currencyCode) : '—'}</span>
                </div>
                <p className={styles.fineprint}>
                  Delivery is confirmed at checkout. Prices and totals come from our store.
                </p>
              </div>

              <div className={styles.actions}>
                <Link href="/cart" className={styles.secondaryLink} onClick={onClose}>
                  View bag
                </Link>
                <Link href="/checkout" className={styles.primaryLink} onClick={onClose}>
                  Checkout
                </Link>
              </div>
            </>
          ) : null}
        </div>
      </aside>
    </>
  );
}
