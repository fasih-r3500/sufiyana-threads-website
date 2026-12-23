'use client';

import { useActionState, useCallback, useEffect, useRef, useState } from 'react';
import { placeOrderAction } from '@/lib/checkout/actions';
import { formatMoney } from '@/lib/money';
import styles from './Checkout.module.css';

const TURNSTILE_SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const TURNSTILE_WAIT_MS = 5000;
const TURNSTILE_SCRIPT_TIMEOUT_MS = 8000;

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
  turnstileSiteKey = '',
}) {
  const [state, formAction, pending] = useActionState(placeOrderAction, {});
  const [checking, setChecking] = useState(false);
  const siteKey = turnstileSiteKey.trim();
  const formRef = useRef(null);
  const widgetContainerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const tokenInputRef = useRef(null);
  const unavailableInputRef = useRef(null);
  const tokenRef = useRef('');
  const unavailableRef = useRef(false);
  const bypassRef = useRef(false);
  const waitersRef = useRef([]);
  const totalLabel = total != null ? formatMoney(total, currencyCode) : null;

  const resolveWaiters = useCallback(() => {
    const waiters = waitersRef.current;
    waitersRef.current = [];
    for (const finish of waiters) finish();
  }, []);

  const acceptToken = useCallback(
    (token) => {
      tokenRef.current = token;
      unavailableRef.current = false;
      if (tokenInputRef.current) tokenInputRef.current.value = token;
      if (unavailableInputRef.current) unavailableInputRef.current.value = '';
      resolveWaiters();
    },
    [resolveWaiters],
  );

  const markUnavailable = useCallback(() => {
    unavailableRef.current = true;
    if (unavailableInputRef.current) unavailableInputRef.current.value = '1';
    resolveWaiters();
  }, [resolveWaiters]);

  const resetTurnstile = useCallback(() => {
    tokenRef.current = '';
    unavailableRef.current = false;
    if (tokenInputRef.current) tokenInputRef.current.value = '';
    if (unavailableInputRef.current) unavailableInputRef.current.value = '';
    if (widgetIdRef.current != null && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        widgetIdRef.current = null;
      }
    }
  }, []);

  function waitForTurnstile() {
    if (tokenRef.current || unavailableRef.current) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setTimeout(markUnavailable, TURNSTILE_WAIT_MS);
      waitersRef.current.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  useEffect(() => {
    if (!siteKey || methods.length === 0) return undefined;

    let cancelled = false;
    let activeScript = null;
    let loadTimer = null;

    const renderWidget = () => {
      if (cancelled || !window.turnstile || widgetIdRef.current != null) return;
      if (!widgetContainerRef.current) return;
      if (loadTimer) {
        clearTimeout(loadTimer);
        loadTimer = null;
      }
      widgetIdRef.current = window.turnstile.render(widgetContainerRef.current, {
        sitekey: siteKey,
        action: 'place_order',
        appearance: 'interaction-only',
        callback: (token) => {
          if (!cancelled) acceptToken(token);
        },
        'error-callback': () => {
          markUnavailable();
          return true;
        },
        'expired-callback': () => {
          tokenRef.current = '';
          if (tokenInputRef.current) tokenInputRef.current.value = '';
          if (widgetIdRef.current != null && window.turnstile) {
            try {
              window.turnstile.reset(widgetIdRef.current);
            } catch {
              widgetIdRef.current = null;
            }
          }
        },
        'timeout-callback': markUnavailable,
      });
    };

    const scriptFailed = () => {
      if (loadTimer) {
        clearTimeout(loadTimer);
        loadTimer = null;
      }
      if (!cancelled) markUnavailable();
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const existing = document.querySelector('script[data-sufiyana-turnstile]');
      activeScript = existing || document.createElement('script');
      if (!existing) {
        activeScript.src = TURNSTILE_SCRIPT_SRC;
        activeScript.async = true;
        activeScript.defer = true;
        activeScript.dataset.sufiyanaTurnstile = 'true';
        document.head.appendChild(activeScript);
      }
      activeScript.addEventListener('load', renderWidget);
      activeScript.addEventListener('error', scriptFailed);
      loadTimer = setTimeout(scriptFailed, TURNSTILE_SCRIPT_TIMEOUT_MS);
    }

    return () => {
      cancelled = true;
      if (loadTimer) clearTimeout(loadTimer);
      if (activeScript) {
        activeScript.removeEventListener('load', renderWidget);
        activeScript.removeEventListener('error', scriptFailed);
      }
      if (widgetIdRef.current != null && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // The widget is already gone; nothing to remove.
        }
        widgetIdRef.current = null;
      }
    };
  }, [methods.length, siteKey, acceptToken, markUnavailable]);

  useEffect(() => {
    if (!siteKey || !state?.error) return;
    resetTurnstile();
  }, [state, siteKey, resetTurnstile]);

  async function handleSubmit(event) {
    if (!siteKey) return;
    if (bypassRef.current) {
      bypassRef.current = false;
      return;
    }
    if (tokenRef.current || unavailableRef.current) return;

    event.preventDefault();
    setChecking(true);
    await waitForTurnstile();
    setChecking(false);
    bypassRef.current = true;
    formRef.current?.requestSubmit();
  }

  if (methods.length === 0) {
    return (
      <p className={styles.notice}>
        No payment method is available for this delivery option. Please go back and choose a
        delivery option, or message us on WhatsApp and we will help.
      </p>
    );
  }

  return (
    <form ref={formRef} action={formAction} onSubmit={handleSubmit}>
      {state?.error ? (
        state.code === 'open_order_cap' ? (
          <div className={`${styles.alert} ${styles.capAlert}`} role="alert">
            <p className={styles.capAlertTitle}>We could not place this order</p>
            <p>{state.error}</p>
          </div>
        ) : (
          <p className={styles.alert} role="alert">
            {state.error}
          </p>
        )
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

      {siteKey ? (
        <>
          <div ref={widgetContainerRef} className={styles.turnstile} data-turnstile-widget />
          <input ref={tokenInputRef} type="hidden" name="cf-turnstile-response" defaultValue="" />
          <input
            ref={unavailableInputRef}
            type="hidden"
            name="turnstile_unavailable"
            defaultValue=""
          />
        </>
      ) : null}

      <button type="submit" className={styles.submit} disabled={pending || checking}>
        {pending || checking ? 'Placing your order…' : totalLabel ? `Place order — ${totalLabel}` : 'Place order'}
      </button>

      <p className={styles.fineprint}>
        Nothing is charged automatically. Bank transfers and Cash on Delivery are confirmed with a
        person, and the total above is what the store has calculated for this order.
      </p>
    </form>
  );
}
