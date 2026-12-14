/** PKR price formatters, safe for client components. */

export function formatPkr(amount) {
  const value = Number(amount) || 0;
  return `PKR ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)}`;
}

/** Hero sale slide style: "Rs. 13,500". */
export function formatRs(amount) {
  const value = Number(amount) || 0;
  return `Rs. ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)}`;
}

/**
 * A backend amount in the currency the backend says the cart is in.
 *
 * Cart and order totals always come from the store object; this only formats
 * them. PKR keeps the shop's "PKR 6,500" style, any other currency uses Intl so
 * a future region cannot be mislabelled as rupees.
 */
export function formatMoney(amount, currencyCode = 'pkr') {
  const value = Number(amount);
  const safe = Number.isFinite(value) ? value : 0;
  const code = String(currencyCode || 'pkr').toUpperCase();

  if (code === 'PKR') return formatPkr(safe);

  const fractionDigits = Number.isInteger(safe) ? 0 : 2;
  try {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: fractionDigits,
      minimumFractionDigits: fractionDigits,
    }).format(safe);
  } catch {
    return `${code} ${safe.toFixed(fractionDigits)}`;
  }
}
