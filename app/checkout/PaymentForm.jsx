'use client';

import { useActionState } from 'react';
import { placeOrderAction } from '@/lib/checkout/actions';
import { formatMoney } from '@/lib/money';
import styles from './Checkout.module.css';

/**
 * Payment choice and order placement.
 *
 * `methods` is already the narrowed list: what the store lists for the cart's
 * region, minus anything the buyer's address or delivery option cannot have
 * (`paymentChoices` in `lib/checkout/lanes.js` decides that, once).
 * `cashOnDeliveryNotice` is the one sentence shown when cash on delivery is not
 * on offer, so the buyer is never left wondering where it went.
 * "Place order" is the only thing that completes the cart, and it redirects only
 * when the store returned an order — a refusal comes back as a readable message.
 */
export default function PaymentForm({
  methods = [],
  cashOnDeliveryNotice = null,
  currencyCode = 'pkr',
  total = null,
}) {
  const [state, formAction, pending] = useActionState(placeOrderAction, {});
  const totalLabel = total != null ? formatMoney(total, currencyCode) : null;

  if (methods.length === 0) {
    return (
      <p className={styles.notice}>
        No payment method is available for this delivery option. Please go back and choose a
        delivery option, or message us on WhatsApp and we will help.
      </p>
    );
  }

  return (
    <form action={formAction}>
      {state?.error ? (
        <p className={styles.alert} role="alert">
          {state.error}
        </p>
      ) : null}

      {cashOnDeliveryNotice ? (
        <p className={`${styles.notice} ${styles.optionsNotice}`} role="status">
          {cashOnDeliveryNotice}
        </p>
      ) : null}

      <ul className={styles.options} role="radiogroup" aria-label="Payment methods">
        {methods.map((method, index) => (
          <li key={method.provider_id} className={styles.option}>
            <input
              className={styles.radio}
              type="radio"
              name="provider_id"
              id={`payment-${method.provider_id}`}
              value={method.provider_id}
              defaultChecked={index === 0}
              required
            />
            <div className={styles.optionBody}>
              <label className={styles.optionName} htmlFor={`payment-${method.provider_id}`}>
                {method.label}
              </label>
              {method.summary ? <p className={styles.optionMeta}>{method.summary}</p> : null}

              {Array.isArray(method.steps) && method.steps.length > 0 ? (
                <details className={styles.stepsToggle}>
                  <summary>What happens next</summary>
                  <ol className={styles.steps}>
                    {method.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </details>
              ) : null}
            </div>
          </li>
        ))}
      </ul>

      <button type="submit" className={styles.submit} disabled={pending}>
        {pending ? 'Placing your order…' : totalLabel ? `Place order — ${totalLabel}` : 'Place order'}
      </button>

      <p className={styles.fineprint}>
        Nothing is charged automatically. Bank transfers and Cash on Delivery are confirmed with a
        person, and the total above is what the store has calculated for this order.
      </p>
    </form>
  );
}
