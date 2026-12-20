import { after } from 'next/server';
import { cookies, headers } from 'next/headers';
import { MARKETING_CONSENT_COOKIE, normalizeConsent } from './core.js';
import { metaConversionsConfigured, sendPurchaseConversion } from './capi.js';

function firstForwardedIp(value) {
  return String(value ?? '')
    .split(',')[0]
    .trim();
}

/**
 * Schedules the server-side Purchase after the order response has been sent.
 * Nothing here is allowed to delay or fail an order: without a configured
 * token or accepted consent the callback either does not run or returns before
 * any network request.
 */
export function scheduleMetaPurchaseConversion(payload) {
  if (!payload?.orderId || !Array.isArray(payload.items) || payload.items.length === 0) {
    return false;
  }
  if (!metaConversionsConfigured()) return false;

  try {
    after(async () => {
      try {
        const cookieStore = await cookies();
        const consent = normalizeConsent(cookieStore.get(MARKETING_CONSENT_COOKIE)?.value);
        if (consent !== 'accepted') return;

        const headerStore = await headers();
        await sendPurchaseConversion({
          ...payload,
          userData: {
            clientIp:
              firstForwardedIp(headerStore.get('x-forwarded-for')) ||
              headerStore.get('x-real-ip')?.trim() ||
              '',
            clientUserAgent: headerStore.get('user-agent') || '',
            fbp: cookieStore.get('_fbp')?.value || '',
            fbc: cookieStore.get('_fbc')?.value || '',
          },
        });
      } catch {
        // Analytics errors must never surface in the checkout response.
      }
    });
    return true;
  } catch {
    return false;
  }
}
