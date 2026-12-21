import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage';
import Link from 'next/link';
import { removeItemAction, updateQuantityAction } from '@/lib/checkout/actions';
import { readCartState } from '@/lib/checkout/cart-service';
import { formatMoney } from '@/lib/money';
import { whatsappEnabled, whatsappUrl } from '@/lib/whatsapp';
import styles from './Cart.module.css';

// Per-buyer pages: the cart cookie and the store's live answer must be read
// on every request, never prerendered once and served to everyone.
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Basket',
  robots: { index: false, follow: false },
};

function QuantityButton({ lineId, quantity, label, children, disabled }) {
  return (
    <form action={updateQuantityAction} className={styles.quantityForm}>
      <input type="hidden" name="lineId" value={lineId} />
      <input type="hidden" name="quantity" value={quantity} />
      <button
        type="submit"
        className={styles.quantityButton}
        aria-label={label}
        disabled={disabled}
      >
        {children}
      </button>
    </form>
  );
}

export default async function CartPage() {
  const state = await readCartState();

  if (state.status === 'unconfigured') {
    return (
      <main className={styles.page}>
        <p className={styles.eyebrow}>Sufiyana Threads</p>
        <h1 className={styles.heading}>Your basket</h1>
        <p className={styles.copy}>
          The shop is connecting. Your basket will open here in a moment — if it does not, please
          try again shortly.
        </p>
        <Link href="/shop" className={styles.link}>
          Browse the shop
        </Link>
      </main>
    );
  }

  if (state.status === 'error') {
    return (
      <main className={styles.page}>
        <p className={styles.eyebrow}>One moment</p>
        <h1 className={styles.heading}>We could not open your basket</h1>
        <p className={styles.copy} role="alert">
          {state.message}
        </p>
        <div className={styles.stateActions}>
          <Link href="/cart" className={styles.link}>
            Try again
          </Link>
          <Link href="/shop" className={styles.linkQuiet}>
            Back to the shop
          </Link>
        </div>
      </main>
    );
  }

  if (state.status === 'empty' || !state.view?.hasItems) {
    return (
      <main className={styles.page}>
        <p className={styles.eyebrow}>Sufiyana Threads</p>
        <h1 className={styles.heading}>Your basket is empty</h1>
        <p className={styles.copy}>
          Every piece is made by hand. Find the one you want and it will wait for you here.
        </p>
        <Link href="/shop" className={styles.link}>
          Browse the shop
        </Link>
      </main>
    );
  }

  const cart = state.view;

  return (
    <main className={styles.shopPage}>
      <div className={styles.cartHeader}>
        <p className={styles.eyebrow}>Sufiyana Threads</p>
        <h1 className={styles.heading}>Your basket</h1>
        <p className={styles.copy}>
          {cart.itemCount === 1 ? 'One piece' : `${cart.itemCount} pieces`} in your bag. Delivery is
          confirmed at checkout.
        </p>
      </div>

      <div className={styles.layout}>
        <section className={styles.items} aria-label="Items in your basket">
          {cart.items.map((item) => (
            <article key={item.id} className={styles.item}>
              <div className={styles.thumb}>
                {item.thumbnail ? (
                  <ResponsiveImage
                    src={item.thumbnail}
                    alt={item.title}
                    fill
                    sizes="(max-width: 640px) 96px, 120px"
                    className={styles.thumbImg}
                  />
                ) : null}
              </div>

              <div className={styles.itemBody}>
                <div className={styles.itemTop}>
                  <div>
                    <h2 className={styles.itemTitle}>
                      {item.href ? (
                        <Link href={item.href} className={styles.itemLink}>
                          {item.title}
                        </Link>
                      ) : (
                        item.title
                      )}
                    </h2>
                    {item.productSubtitle ? (
                      <p className={styles.itemSubtitle}>{item.productSubtitle}</p>
                    ) : null}
                    {item.size ? <p className={styles.itemMeta}>Size {item.size}</p> : null}
                    {item.unitPrice != null ? (
                      <p className={styles.itemMeta}>
                        {formatMoney(item.unitPrice, cart.currencyCode)} each
                      </p>
                    ) : null}
                  </div>

                  {item.lineTotal != null ? (
                    <p className={styles.itemTotal}>
                      {formatMoney(item.lineTotal, cart.currencyCode)}
                    </p>
                  ) : null}
                </div>

                <div className={styles.itemControls}>
                  <div className={styles.quantity}>
                    <QuantityButton
                      lineId={item.id}
                      quantity={item.quantity - 1}
                      label={`Remove one ${item.title}`}
                      disabled={item.quantity <= 1}
                    >
                      −
                    </QuantityButton>
                    <span className={styles.quantityValue} aria-live="polite">
                      {item.quantity}
                    </span>
                    <QuantityButton
                      lineId={item.id}
                      quantity={item.quantity + 1}
                      label={`Add one ${item.title}`}
                    >
                      +
                    </QuantityButton>
                  </div>

                  <form action={removeItemAction}>
                    <input type="hidden" name="lineId" value={item.id} />
                    <button type="submit" className={styles.remove}>
                      Remove
                    </button>
                  </form>
                </div>
              </div>
            </article>
          ))}

          <Link href="/shop" className={styles.continue}>
            ← Continue shopping
          </Link>
        </section>

        <aside className={styles.summary} aria-label="Order summary">
          <h2 className={styles.summaryHeading}>Order summary</h2>

          <dl className={styles.summaryList}>
            <div className={styles.summaryRow}>
              <dt>Subtotal</dt>
              <dd>
                {cart.itemTotal != null ? formatMoney(cart.itemTotal, cart.currencyCode) : '—'}
              </dd>
            </div>

            {cart.discountTotal != null && cart.discountTotal > 0 ? (
              <div className={styles.summaryRow}>
                <dt>Discount</dt>
                <dd>−{formatMoney(cart.discountTotal, cart.currencyCode)}</dd>
              </div>
            ) : null}

            <div className={styles.summaryRow}>
              <dt>Delivery</dt>
              <dd>
                {cart.shipping
                  ? cart.shippingTotal === 0
                    ? 'Free'
                    : formatMoney(cart.shippingTotal, cart.currencyCode)
                  : 'Chosen at checkout'}
              </dd>
            </div>

            {cart.taxTotal != null && cart.taxTotal > 0 ? (
              <div className={styles.summaryRow}>
                <dt>Tax</dt>
                <dd>{formatMoney(cart.taxTotal, cart.currencyCode)}</dd>
              </div>
            ) : null}

            <div className={`${styles.summaryRow} ${styles.totalRow}`}>
              <dt>Total</dt>
              <dd>{cart.total != null ? formatMoney(cart.total, cart.currencyCode) : '—'}</dd>
            </div>
          </dl>

          <p className={styles.fineprint}>
            Every price and total above comes from our store; delivery is added at checkout once you
            choose an option.
          </p>

          <Link href="/checkout" className={styles.checkout}>
            Proceed to checkout
          </Link>

          {whatsappEnabled ? (
            <a
              href={whatsappUrl('Hello Sufiyana Threads! I have a question about my basket.')}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.whatsapp}
            >
              Ask about your order on WhatsApp
            </a>
          ) : null}
        </aside>
      </div>
    </main>
  );
}
