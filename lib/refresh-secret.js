import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (value) => createHash('sha256').update(value).digest();

/** True only for `Bearer <secret>`. With no secret configured, nothing is accepted. */
export function refreshAllowed(authorization, secret) {
  if (!secret) return false;
  return timingSafeEqual(digest(authorization ?? ''), digest(`Bearer ${secret}`));
}
