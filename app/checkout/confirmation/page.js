import Link from 'next/link';
import { readConfirmationState } from '@/lib/checkout/cart-service';
import {
  isCashOnDelivery,
  orderMetaEligibility,
  orderWhatsAppMessage,
} from '@/lib/checkout/order-view';
import PurchaseTracker from '@/components/MetaPixel/PurchaseTracker';
import TrackedContactLink from '@/components/MetaPixel/TrackedContactLink';
import { formatMoney } from '@/lib/money';
import { whatsappEnabled, whatsappUrl } from '@/lib/whatsapp';
import styles from './Confirmation.module.css';

// Per-buyer pages: the cart cookie and the store's live answer must be read
// on every request, never prerendered once and served to everyone.
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Order confirmed',
  robots: { index: false, follow: false },
};

const FALLBACK_STEPS = [
  'We have your order and will confirm it with you on WhatsApp.',
  'Keep your order reference to hand when you message us.',
  'If anything changes, reply on WhatsApp and we will update you.',
];

function Message({ title, message, children }) {
  return (
    <main className={styles.page}>
      <p className={styles.eyebrow}>Sufiyana Threads</p>
      <h1 className={styles.heading}>{title}</h1>
      <p className={styles.copy} role="status">
        {message}
      </p>
      <div className={styles.actions}>{children}</div>
    </main>
  );
}

export default async function ConfirmationPage() {
  const state = await readConfirmationState();

  if (state.status === 'unconfigured') {
    return (
      <Message
        title="Order confirmation"
        message="The shop is connecting. Your confirmation will open here in a moment — if it does not, message us on WhatsApp with your order reference."
      >
        <Link href="/shop" className={styles.primary}>
          Browse the shop
        </Link>
      </Message>
    );
  }

  if (state.status === 'missing') {
    return (
      <Message
        title="No recent order"
        message="We could not find a recent order in this browser. If you have just placed one, check the confirmation email or message us on WhatsApp with your order reference."
      >
        <Link href="/shop" className={styles.primary}>
          Browse the shop
        </Link>
        <Link href="/cart" className={styles.secondary}>
          Your basket
        </Link>
      </Message>
    );
  }

  if (state.status === 'error') {
    return (
      <Message title="We could not load your order" message={state.message}>
        <Link href="/checkout/confirmation" className={styles.primary}>
          Try again
        </Link>
        <Link href="/shop" className={styles.secondary}>
          Browse the shop
        </Link>
      </Message>
    );
  }

  const { order, view } = state;
  const method = state.method ?? null;
  const instructions = state.instructions ?? null;
  const instructionLines = Array.isArray(instructions?.lines) ? instructions.lines : [];
  const cashOnDelivery = isCashOnDelivery({ order, method, instructions });
  const isBankTransfer = !cashOnDelivery;
  const metaEligibility = orderMetaEligibility({ order, method, instructions });
  const metaItems = view.items.map((item) => ({
    sku: item.productSku || item.sku,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
  }));
  const steps = Array.isArray(method?.steps) && method.steps.length > 0
    ? method.steps
    : FALLBACK_STEPS;
  const holdHours =
    instructions?.hold_hours ?? method?.hold_hours ?? (isBankTransfer ? 48 : null);

  const waHref =
    (whatsappEnabled ? whatsappUrl(orderWhatsAppMessage({ order, cashOnDelivery })) : null) ??
    instructions?.whatsapp_url ??
    method?.whatsapp_url ??
    null;

  return (
    <main className={styles.page}>
      <PurchaseTracker
        orderId={order.id}
        items={metaItems}
        value={view.total}
        currency={view.currencyCode.toUpperCase()}
        eligible={metaEligibility.eligible}
      />
      <header className={styles.header}>
        <p className={styles.eyebrow}>Order confirmed</p>
        <h1 className={styles.heading}>Thank you — your order is placed</h1>
        <p className={styles.reference}>
          <span className={styles.referenceLabel}>Order reference</span>
          <strong data-testid="order-reference">{view.reference}</strong>
        </p>
        <p className={styles.copy}>
          Keep this reference to hand: quote it on your transfer and on WhatsApp so we can match
          your message to the order straight away.
        </p>
      </header>

      <div className={styles.layout}>
        <div className={styles.main}>
          <section className={styles.card} aria-labelledby="confirmation-next-heading">
            <h2 id="confirmation-next-heading" className={styles.cardHeading}>
              What happens next
            </h2>

            <p className={styles.methodLine}>
              {method?.label ? <strong>{method.label}.</strong> : null}{' '}
              {isBankTransfer
                ? `We hold your order${holdHours ? ` for ${holdHours} hours` : ''} while the transfer clears.`
                : 'Pay the rider in cash when your order arrives.'}
            </p>

            {instructionLines.length > 0 ? (
              <dl className={styles.instructionList}>
                {instructionLines.map((line, index) => (
                  <div key={`${line.label}-${index}`} className={styles.instructionRow}>
                    <dt>{line.label}</dt>
                    <dd>{line.value}</dd>
                  </div>
                ))}
                <div className={styles.instructionRow}>
                  <dt>Reference</dt>
                  <dd>{view.reference}</dd>
                </div>
              </dl>
            ) : (
              <ol className={styles.steps}>
                {steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            )}

            {isBankTransfer ? (
              <p className={styles.fineprint}>
                If you did not see our bank details, send us a message on WhatsApp and we will send
                them for this order. Nothing has been charged yet.
              </p>
            ) : null}

            {waHref ? (
              <TrackedContactLink
                placement="order_confirmation_whatsapp"
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.whatsapp}
              >
                {isBankTransfer ? 'Send your transfer on WhatsApp' : 'Confirm delivery on WhatsApp'}
              </TrackedContactLink>
            ) : null}
          </section>

          <section className={styles.card} aria-labelledby="confirmation-summary-heading">
            <h2 id="confirmation-summary-heading" className={styles.cardHeading}>
              Your order
            </h2>

            <ul className={styles.items}>
              {view.items.map((item) => (
                <li key={item.id} className={styles.item}>
                  <span>
                    <span className={styles.itemName}>{item.title}</span>
                    {item.productSubtitle ? (
                      <span className={styles.itemSubtitle}>{item.productSubtitle}</span>
                    ) : null}
                    <span className={styles.itemMeta}>
                      {item.size ? `Size ${item.size} · ` : ''}
                      Quantity {item.quantity}
                    </span>
                  </span>
                  <span className={styles.itemAmount}>
                    {item.lineTotal != null
                      ? formatMoney(item.lineTotal, view.currencyCode)
                      : item.unitPrice != null
                        ? formatMoney(item.unitPrice, view.currencyCode)
                        : '—'}
                  </span>
                </li>
              ))}
            </ul>

            <dl className={styles.totals}>
              <div className={styles.totalRow}>
                <dt>Subtotal</dt>
                <dd>
                  {view.itemTotal != null ? formatMoney(view.itemTotal, view.currencyCode) : '—'}
                </dd>
              </div>
              <div className={styles.totalRow}>
                <dt>Delivery</dt>
                <dd>
                  {view.shippingTotal === 0
                    ? 'Free'
                    : view.shippingTotal != null
                      ? formatMoney(view.shippingTotal, view.currencyCode)
                      : '—'}
                </dd>
              </div>
              {view.taxTotal != null && view.taxTotal > 0 ? (
                <div className={styles.totalRow}>
                  <dt>Tax</dt>
                  <dd>{formatMoney(view.taxTotal, view.currencyCode)}</dd>
                </div>
              ) : null}
              <div className={`${styles.totalRow} ${styles.grandTotal}`}>
                <dt>Total</dt>
                <dd>{view.total != null ? formatMoney(view.total, view.currencyCode) : '—'}</dd>
              </div>
            </dl>
          </section>
        </div>

        <aside className={styles.aside}>
          <section className={styles.card}>
            <h2 className={styles.cardHeading}>Delivering to</h2>
            {view.address ? (
              <address className={styles.address}>
                {[view.address.first_name, view.address.last_name].filter(Boolean).join(' ')}
                <br />
                {view.address.address_1}
                {view.address.address_2 ? (
                  <>
                    <br />
                    {view.address.address_2}
                  </>
                ) : null}
                <br />
                {[view.address.city, view.address.province, view.address.postal_code]
                  .filter(Boolean)
                  .join(', ')}
                <br />
                {String(view.address.country_code ?? '').toUpperCase()}
                {view.address.phone ? (
                  <>
                    <br />
                    {view.address.phone}
                  </>
                ) : null}
              </address>
            ) : null}

            {view.shipping ? (
              <p className={styles.metaLine}>
                <span>Delivery</span> {view.shipping.name}
              </p>
            ) : null}

            {view.email ? (
              <p className={styles.metaLine}>
                <span>Email</span> {view.email}
              </p>
            ) : null}
          </section>

          <Link href="/shop" className={styles.secondary}>
            Continue shopping
          </Link>
        </aside>
      </div>
    </main>
  );
}
