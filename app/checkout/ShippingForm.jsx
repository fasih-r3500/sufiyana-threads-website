'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { chooseShippingAction } from '@/lib/checkout/actions';
import { formatMoney } from '@/lib/money';
import styles from './Checkout.module.css';

/**
 * Delivery options for the saved address, as the store returned them.
 *
 * An option with no price is shown as "quoted on request" and is not
 * selectable: it is never turned into a free delivery or an invented number.
 * When every option is unpriced (the UK lane today) completion is blocked with
 * a WhatsApp hand-off so the courier rate can be agreed with a human.
 */
export default function ShippingForm({
  options = [],
  selectedOptionId = null,
  currencyCode = 'pkr',
  whatsappHref = null,
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(chooseShippingAction, {});

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  const priced = options.filter((option) => !option.quotedOnRequest);
  const quoted = options.filter((option) => option.quotedOnRequest);

  if (priced.length === 0) {
    return (
      <div>
        <p className={styles.notice}>
          <strong>Delivery is quoted on request.</strong> The shop has not published a delivery
          price for this address yet. It is not free, and this order cannot be completed here —
          message us on WhatsApp and we will confirm the courier rate with you.
        </p>

        <ul className={styles.options}>
          {quoted.map((option) => (
            <li key={option.id} className={styles.quotedOption}>
              <div>
                <p className={styles.optionName}>{option.name}</p>
                {option.description ? <p className={styles.optionMeta}>{option.description}</p> : null}
              </div>
              <span className={styles.quotedPrice}>Quoted on request</span>
            </li>
          ))}
        </ul>

        {whatsappHref ? (
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={styles.linkButton}>
            Ask for a delivery quote on WhatsApp
          </a>
        ) : null}
      </div>
    );
  }

  return (
    <form action={formAction}>
      {state?.error ? (
        <p className={styles.alert} role="alert">
          {state.error}
        </p>
      ) : null}

      <ul className={styles.options} role="radiogroup" aria-label="Delivery options">
        {priced.map((option) => (
          <li
            key={option.id}
            className={`${styles.option} ${option.id === selectedOptionId ? styles.optionSelected : ''}`}
          >
            <input
              className={styles.radio}
              type="radio"
              name="option_id"
              id={`shipping-${option.id}`}
              value={option.id}
              defaultChecked={option.id === selectedOptionId}
              required
            />
            <div className={styles.optionBody}>
              <div className={styles.optionTop}>
                <label className={styles.optionName} htmlFor={`shipping-${option.id}`}>
                  {option.name}
                </label>
                <span className={styles.optionPrice}>
                  {option.amount === 0 ? 'Free' : formatMoney(option.amount, currencyCode)}
                </span>
              </div>
              {option.description ? <p className={styles.optionMeta}>{option.description}</p> : null}
            </div>
          </li>
        ))}
      </ul>

      {quoted.length > 0 ? (
        <p className={styles.notice}>
          <strong>Another delivery option is quoted on request.</strong> It has no published price,
          so it cannot be chosen here. Message us on WhatsApp to arrange it.
        </p>
      ) : null}

      <button type="submit" className={styles.submit} disabled={pending}>
        {pending ? 'Saving…' : 'Save delivery option'}
      </button>
    </form>
  );
}
