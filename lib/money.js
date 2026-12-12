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
