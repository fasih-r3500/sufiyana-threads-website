/**
 * A placed order -> the confirmation page's view.
 *
 * The reference, the amounts and the delivery method all come from the order
 * object the store returned. The payment method's "what happens next" steps
 * come from the store's payment-methods route, so the confirmation page can
 * never publish instructions the backend did not write.
 */

import { formatMoney } from '../money.js';
import { amountToNumber } from './lanes.js';
import { rewriteMediaHost } from '../media.js';
import { isCodeBasedTitle } from '../display.js';
import {
  isPurchaseEventEligible,
  normalizePaymentStatus,
  productLevelSku,
} from '../meta/core.js';

/** The customer-facing reference: the store's display number, prefixed `#ST-`. */
export function orderReference(order) {
  const displayId = order?.display_id ?? order?.custom_display_id ?? null;
  if (displayId !== null && displayId !== undefined && displayId !== '') {
    return `#ST-${displayId}`;
  }
  return order?.id ? `#${order.id}` : '';
}

/** The provider id the order's first payment session used. */
export function orderProviderId(order) {
  return order?.payment_collections?.[0]?.payment_sessions?.[0]?.provider_id ?? null;
}

/** The payment method description matching the order, when the store lists it. */
export function orderPaymentMethod(order, methods = []) {
  const providerId = orderProviderId(order);
  if (!providerId) return null;
  return (methods ?? []).find((method) => method.provider_id === providerId) ?? null;
}

export function orderView(order) {
  if (!order) return null;

  const currencyCode = String(order.currency_code || 'pkr').toLowerCase();
  const items = (order.items ?? []).map((item) => {
    const variantSku = item.variant_sku || item.variant?.sku || '';
    const variantTitle = item.variant_title || item.variant?.title || '';
    const productSku = productLevelSku({ variantSku, variantTitle });
    const rawTitle = item.product_title || item.title || '';
    const codeBased = isCodeBasedTitle(rawTitle, productSku);
    return {
      id: item.id,
      title: codeBased ? productSku || rawTitle || variantSku || 'Item' : rawTitle,
      productSubtitle:
        typeof item.product_subtitle === 'string' ? item.product_subtitle.trim() : '',
      size: variantTitle,
      sku: variantSku,
      productSku,
      quantity: Number(item.quantity) || 0,
      unitPrice: amountToNumber(item.unit_price),
      lineTotal: amountToNumber(item.total),
      thumbnail: rewriteMediaHost(item.thumbnail) || null,
    };
  });

  const method = order.shipping_methods?.[0] ?? null;

  return {
    id: order.id,
    reference: orderReference(order),
    status: order.status ?? '',
    email: order.email ?? '',
    currencyCode,
    createdAt: order.created_at ?? null,
    items,
    address: order.shipping_address ?? null,
    shipping: method
      ? { name: method.name ?? 'Delivery', amount: amountToNumber(method.amount) }
      : null,
    itemTotal: amountToNumber(order.item_total),
    shippingTotal: amountToNumber(order.shipping_total),
    taxTotal: amountToNumber(order.tax_total),
    discountTotal: amountToNumber(order.discount_total),
    total: amountToNumber(order.total),
  };
}

/**
 * True when the order was placed with Cash on Delivery. The store's method
 * description decides when it was listed; otherwise the payment session's own
 * method (kept in the instructions cookie) and the order's provider id do.
 */
export function isCashOnDelivery({ order, method = null, instructions = null }) {
  const methodCode = method?.method ?? instructions?.method ?? null;
  const providerId = method?.provider_id ?? orderProviderId(order);
  return methodCode === 'cod' || /cod|cash/i.test(String(providerId ?? ''));
}

export function inferPaymentMethod({ providerId = '', methodCode = '', label = '' } = {}) {
  const explicit = String(methodCode || '').trim().toLowerCase();
  if (explicit) return explicit;

  const haystack = `${providerId || ''} ${label || ''}`.toLowerCase();
  if (/cod|cash/.test(haystack)) return 'cod';
  if (/bank/.test(haystack)) return 'bank_transfer';
  if (/stripe|card/.test(haystack)) return 'stripe';
  return null;
}

/**
 * The same eligibility rule the confirmation page's pixel uses, derived from
 * the order and its payment method. Manual orders are pending in Medusa yet
 * count when placed; card orders count only once captured.
 */
export function orderMetaEligibility({ order, method = null, instructions = null } = {}) {
  const providerId = method?.provider_id ?? orderProviderId(order) ?? '';
  const methodCode = inferPaymentMethod({
    providerId,
    methodCode: method?.method ?? instructions?.method ?? '',
    label: method?.label ?? '',
  });

  const orderStatus = String(order?.status ?? '').trim().toLowerCase();
  const rawStatus =
    order?.payment_status ??
    order?.payment_collections?.[0]?.payment_sessions?.[0]?.status ??
    order?.payment_collections?.[0]?.status ??
    '';
  const paymentStatus =
    orderStatus === 'canceled' || orderStatus === 'cancelled'
      ? 'failed'
      : normalizePaymentStatus(rawStatus);

  return {
    paymentMethod: methodCode,
    paymentStatus,
    eligible: isPurchaseEventEligible(methodCode, paymentStatus),
  };
}

/**
 * The WhatsApp message the buyer sends after placing a manual-payment order.
 * It carries the order reference and the amount, so a human can match the
 * message to the order without asking again.
 */
export function orderWhatsAppMessage({ order, cashOnDelivery }) {
  const reference = orderReference(order);
  const amount = formatMoney(order?.total, order?.currency_code ?? 'pkr');
  if (cashOnDelivery) {
    return `Assalam-o-alaikum, I have placed a Cash on Delivery order ${reference} (${amount}) and would like to confirm my delivery.`;
  }
  return `Assalam-o-alaikum, I have placed order ${reference} (${amount}) and I am sending my bank transfer screenshot here.`;
}
