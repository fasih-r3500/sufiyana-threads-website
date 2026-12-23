import Link from 'next/link';
import { readCheckoutState } from '@/lib/checkout/cart-service';
import { turnstileConfig } from '@/lib/checkout/turnstile';
import { formatMoney } from '@/lib/money';
import { whatsappEnabled, whatsappUrl } from '@/lib/whatsapp';
import AddressForm from './AddressForm';
import CheckoutMetaTracker from './CheckoutMetaTracker';
import PaymentForm from './PaymentForm';
import ShippingForm from './ShippingForm';
import styles from './Checkout.module.css';

// Per-buyer pages: the cart cookie and the store's live answer must be read
// on every request, never prerendered once and served to everyone.
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Checkout',
  robots: { index: false, follow: false },
};

function StoreMessage({ title, message, children }) {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Sufiyana Threads</p>
        <h1 className={styles.heading}>{title}</h1>
        <p className={styles.intro} role="status">
          {message}
        </p>
        {children}
      </header>
    </main>
  );
}

export default async function CheckoutPage() {
  const state = await readCheckoutState();

  if (state.status === 'unconfigured') {
    return (
      <StoreMessage
        title="Checkout"
        message="The shop is connecting. Checkout will open here in a moment — if it does not, please try again shortly."
      >
        <div className={styles.emptyActions}>
          <Link href="/cart" className={styles.linkButton}>
            Back to your basket
          </Link>
        </div>
      </StoreMessage>
    );
  }

  if (state.status === 'error') {
    return (
      <StoreMessage title="We could not open checkout" message={state.message}>
        <div className={styles.emptyActions}>
          <Link href="/checkout" className={styles.linkButton}>
            Try again
          </Link>
          <Link href="/cart" className={styles.quietLink}>
            Back to your basket
          </Link>
        </div>
      </StoreMessage>
    );
  }

  if (state.status === 'empty' || !state.view?.hasItems) {
    return (
      <StoreMessage
        title="Your basket is empty"
        message="Add a piece to your bag before checking out. Every price and total is shown by our store."
      >
        <div className={styles.emptyActions}>
          <Link href="/shop" className={styles.linkButton}>
            Browse the shop
          </Link>
        </div>
      </StoreMessage>
    );
  }

  const { cart, view, address, countries, hasAddress, options, optionsError } = state;
  const { selectedOption, staleShippingOption, paymentMethods, cashOnDeliveryNotice } = state;
  const { methodsError, regionError } = state;
  const turnstile = turnstileConfig();
  const currency = view.currencyCode;
  const metaItems = view.items.map((item) => ({
    sku: item.productSku || item.sku,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
  }));

  const helpHref = whatsappEnabled
    ? whatsappUrl(
        `Hello Sufiyana Threads! I am checking out${
          address?.city ? ` for delivery to ${address.city}` : ''
        } and need help with the delivery. My basket total is ${
          view.total != null ? formatMoney(view.total, currency) : 'not yet calculated'
        }.`,
      )
    : null;

  return (
    <main className={styles.page}>
      <CheckoutMetaTracker items={metaItems} currency={currency.toUpperCase()} />
      <header className={styles.header}>
        <p className={styles.eyebrow}>Sufiyana Threads</p>
        <h1 className={styles.heading}>Checkout</h1>
        <p className={styles.intro}>
          {cart.email ? <>Confirmation will go to {cart.email}. </> : null}
          Delivery and payment are confirmed with you before anything is charged.
        </p>
      </header>

      <div className={styles.layout}>
        <div className={styles.sections}>
          <section className={styles.section} aria-labelledby="checkout-address-heading">
            <div className={styles.sectionHead}>
              <h2 id="checkout-address-heading" className={styles.sectionTitle}>
                1 · Contact &amp; delivery address
              </h2>
            </div>

            {regionError ? (
              <p className={styles.alert} role="alert">
                {regionError}
              </p>
            ) : null}

            <AddressForm
              countries={countries}
              address={address}
              email={cart.email ?? ''}
              hasAddress={hasAddress}
            />
          </section>

          <section className={styles.section} aria-labelledby="checkout-delivery-heading">
            <div className={styles.sectionHead}>
              <h2 id="checkout-delivery-heading" className={styles.sectionTitle}>
                2 · Delivery
              </h2>
              {selectedOption ? (
                <p className={styles.sectionNote}>{selectedOption.name}</p>
              ) : null}
            </div>

            {!hasAddress ? (
              <p className={styles.hint}>
                Save your address and the delivery options the shop has for it will appear here.
              </p>
            ) : optionsError ? (
              <>
                <p className={styles.alert} role="alert">
                  {optionsError}
                </p>
                {helpHref ? (
                  <a
                    href={helpHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.linkButton}
                  >
                    Ask about delivery on WhatsApp
                  </a>
                ) : null}
              </>
            ) : options.length === 0 ? (
              <>
                <p className={styles.alert} role="alert">
                  We have no delivery option for this address. Check the address, or message us on
                  WhatsApp and we will arrange delivery.
                </p>
                {helpHref ? (
                  <a
                    href={helpHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.linkButton}
                  >
                    Arrange delivery on WhatsApp
                  </a>
                ) : null}
              </>
            ) : (
              <>
                {staleShippingOption ? (
                  <p className={styles.notice} role="status">
                    The delivery option saved on your bag is no longer available for this address.
                    Choose one below to continue.
                  </p>
                ) : null}

                <ShippingForm
                  options={options}
                  selectedOptionId={selectedOption?.id ?? null}
                  currencyCode={currency}
                  whatsappHref={helpHref}
                />
              </>
            )}
          </section>

          <section className={styles.section} aria-labelledby="checkout-payment-heading">
            <div className={styles.sectionHead}>
              <h2 id="checkout-payment-heading" className={styles.sectionTitle}>
                3 · Payment
              </h2>
            </div>

            {methodsError ? (
              <p className={styles.alert} role="alert">
                {methodsError}
              </p>
            ) : selectedOption && !selectedOption.quotedOnRequest ? (
              <PaymentForm
                methods={paymentMethods}
                cashOnDeliveryNotice={cashOnDeliveryNotice}
                currencyCode={currency}
                total={view.total}
                turnstileSiteKey={turnstile.configured ? turnstile.siteKey : ''}
              />
            ) : (
              <p className={styles.hint}>
                Save a delivery option with a published price and the payment methods for it will
                appear here.
              </p>
            )}
          </section>

          <p className={styles.fineprint}>
            <Link href="/cart" className={styles.quietLink}>
              ← Back to your basket
            </Link>
          </p>
        </div>

        <aside className={styles.summary} aria-label="Order summary">
          <h2 className={styles.summaryHeading}>Order summary</h2>

          <ul className={styles.summaryItems}>
            {view.items.map((item) => (
              <li key={item.id} className={styles.summaryItem}>
                <span>
                  <span className={styles.summaryItemName}>{item.title}</span>
                  {item.productSubtitle ? (
                    <span className={styles.summaryItemSubtitle}>{item.productSubtitle}</span>
                  ) : null}
                  <span className={styles.summaryItemMeta}>
                    {item.size ? `Size ${item.size} · ` : ''}
                    Quantity {item.quantity}
                  </span>
                </span>
                <span className={styles.summaryItemAmount}>
                  {item.lineTotal != null ? formatMoney(item.lineTotal, currency) : '—'}
                </span>
              </li>
            ))}
          </ul>

          <dl className={styles.summaryList}>
            <div className={styles.summaryRow}>
              <dt>Subtotal</dt>
              <dd>{view.itemTotal != null ? formatMoney(view.itemTotal, currency) : '—'}</dd>
            </div>

            {view.discountTotal != null && view.discountTotal > 0 ? (
              <div className={styles.summaryRow}>
                <dt>Discount</dt>
                <dd>−{formatMoney(view.discountTotal, currency)}</dd>
              </div>
            ) : null}

            <div className={styles.summaryRow}>
              <dt>Delivery</dt>
              <dd>
                {view.shipping
                  ? view.shippingTotal === 0
                    ? 'Free'
                    : formatMoney(view.shippingTotal, currency)
                  : 'Chosen above'}
              </dd>
            </div>

            {view.taxTotal != null && view.taxTotal > 0 ? (
              <div className={styles.summaryRow}>
                <dt>Tax</dt>
                <dd>{formatMoney(view.taxTotal, currency)}</dd>
              </div>
            ) : null}

            <div className={`${styles.summaryRow} ${styles.totalRow}`}>
              <dt>Total</dt>
              <dd>{view.total != null ? formatMoney(view.total, currency) : '—'}</dd>
            </div>
          </dl>

          {staleShippingOption ? (
            <p className={styles.notice} role="status">
              The delivery option saved on your bag no longer matches this address. The total below
              updates once you save a new delivery option above.
            </p>
          ) : null}

          <p className={styles.fineprint}>
            Totals are shown exactly as our store returns them. Delivery is added once an option
            above is saved.
          </p>
        </aside>
      </div>
    </main>
  );
}
