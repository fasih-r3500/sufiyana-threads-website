/**
 * A store cart -> the shape the cart page and the drawer render.
 *
 * Every money value here is read from the cart object the store returned. The
 * storefront never recalculates a total, applies a discount or assumes free
 * delivery: it displays what the store says, and labels what it does not have
 * yet ("chosen at checkout", not "free").
 */

import { amountToNumber } from './lanes.js';
import { rewriteMediaHost } from '../media.js';
import { productLevelSku } from '../meta/core.js';
import { isCodeBasedTitle } from '../display.js';

function productHref(item) {
  const handle = item?.product_handle || '';
  return handle ? `/shop/${encodeURIComponent(handle)}` : null;
}

export function cartView(cart) {
  if (!cart) return null;

  const currencyCode = String(cart.currency_code || 'pkr').toLowerCase();
  const items = (cart.items ?? []).map((item) => {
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
      href: productHref(item),
      thumbnail: rewriteMediaHost(item.thumbnail) || null,
      quantity: Number(item.quantity) || 0,
      unitPrice: amountToNumber(item.unit_price),
      lineTotal: amountToNumber(item.total),
    };
  });

  const method = cart.shipping_methods?.[0] ?? null;

  return {
    id: cart.id,
    currencyCode,
    items,
    itemCount: items.reduce((count, item) => count + item.quantity, 0),
    hasItems: items.length > 0,
    email: cart.email ?? '',
    address: cart.shipping_address ?? null,
    regionId: cart.region_id ?? '',
    shipping: method
      ? {
          id: method.id ?? null,
          optionId: method.shipping_option_id ?? null,
          name: method.name ?? 'Delivery',
          amount: amountToNumber(method.amount),
        }
      : null,
    // Totals exactly as the store returned them (null when the field is absent).
    itemTotal: amountToNumber(cart.item_total),
    shippingTotal: amountToNumber(cart.shipping_total),
    taxTotal: amountToNumber(cart.tax_total),
    discountTotal: amountToNumber(cart.discount_total),
    total: amountToNumber(cart.total),
  };
}
