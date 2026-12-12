/**
 * WhatsApp Business contact helpers.
 *
 * The number is configuration, never hard-coded: it comes from
 * NEXT_PUBLIC_WHATSAPP_NUMBER (digits only after normalising). When it is not
 * set, every WhatsApp affordance on the site stays hidden — the same behaviour
 * the live storefront has when the variable is missing.
 */

const rawNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '';

const digits = String(rawNumber).replace(/\D/g, '');

export const whatsappEnabled = digits.length > 0;

export function whatsappUrl(text) {
  if (!whatsappEnabled) return null;
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${digits}${query}`;
}
