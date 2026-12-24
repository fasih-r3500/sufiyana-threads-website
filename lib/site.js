/**
 * Site-wide constants shared by metadata, the footer and JSON-LD blocks.
 * Everything here is public branding information.
 */

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://sufiyanathreads.com';

export const SITE_NAME = 'Sufiyana Threads';

export const SITE_DESCRIPTION =
  'Shop Sufiyana Threads for handcrafted Pakistani clothing — embroidered suits, 2-piece and 3-piece sets, made by Pakistani artisans.';

export const SOCIAL_HANDLE = '@sufiyanathreads';

export const SOCIAL_LINKS = [
  { label: 'Instagram', href: 'https://www.instagram.com/sufiyanathreads/' },
  { label: 'Facebook', href: 'https://www.facebook.com/people/Sufiyana-Threads/61585801809457/' },
  { label: 'Tiktok', href: 'https://www.tiktok.com/@sufiyanathreads' },
];

export const CONTACT_EMAIL = 'info@sufiyanathreads.com';
export const CONTACT_PHONE = '+92 336 8047674';
export const CONTACT_CITY = 'Clifton, Karachi';

export const DEFAULT_OG_IMAGE = `${SITE_URL}/opengraph.jpg`;

/** The `twitter` metadata every page shares; a page that sets its own picture spreads this. */
export const TWITTER_CARD = {
  card: 'summary_large_image',
  title: `${SITE_NAME} | Pakistani Clothing & Suits`,
  description: SITE_DESCRIPTION,
  site: SOCIAL_HANDLE,
};

export const NAV_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'Shop', href: '/shop' },
  { label: 'About Us', href: '/about' },
  { label: 'Contact Us', href: '/contact' },
];

/** Title template mirroring the live site: "<page> | Sufiyana Threads". */
export function pageTitle(title) {
  return title === SITE_NAME ? title : `${title} | ${SITE_NAME}`;
}
