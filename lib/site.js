/**
 * Site-wide constants shared by metadata, the menus, the footer and JSON-LD blocks.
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
  { label: 'TikTok', href: 'https://www.tiktok.com/@sufiyanathreads' },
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

/** The sale phrase shown in the red tag on the hero, the collection banners and the phone menu. */
export const SALE_TAG_TEXT = 'Up to 50% off';

/** Ids of the two sections the menus open: the Shop page's piece list and the home Questions. */
export const PIECES_ID = 'pieces';
export const QUESTIONS_ID = 'questions';

/** The Shop page at its piece list, with only these types ticked. */
function typeHref(...types) {
  return `/shop?type=${types.join(',')}#${PIECES_ID}`;
}

/**
 * The one list of links behind the bar, the phone menu and the footer.
 *
 * A link with a `photo` also names its `place`: the key under which staff publish their own
 * photo for it on the Site images page of the shop admin. The key is the shop's, so it changes
 * only together with the shop admin.
 *
 * New in names no season: the Shop page lists the newest pieces first, so it needs no edit when
 * a collection arrives. The shop's own collections come from `/api/collections`;
 * `collections.builtIn` is what shows until it answers and when it cannot, so a collection
 * added, renamed, reordered or retired is edited there too. So are a new type of clothes, the
 * Kurtis link if the shop stops selling them, and the Sale link when a sale gets its own
 * collection.
 */
export const MENU = {
  newIn: {
    label: 'New in',
    href: `/shop#${PIECES_ID}`,
    photo: '/menu/new-in.jpg',
    place: 'menu-new-in',
  },
  suits: {
    label: 'Suits',
    three: {
      label: '3-piece suits',
      href: typeHref('3-piece-suit'),
      photo: '/menu/3-piece-suits.jpg',
      place: 'menu-3-piece',
    },
    two: {
      label: '2-piece suits',
      href: typeHref('2-piece-suit'),
      photo: '/menu/2-piece-suits.jpg',
      place: 'menu-2-piece',
    },
    all: { label: 'All suits', href: typeHref('3-piece-suit', '2-piece-suit') },
  },
  hijabs: {
    label: 'Hijabs',
    href: typeHref('hijab'),
    photo: '/menu/hijabs.jpg',
    place: 'menu-hijabs',
  },
  kurtis: {
    label: 'Kurtis',
    href: typeHref('kurti'),
    photo: '/menu/kurtis.jpg',
    place: 'menu-kurtis',
  },
  collections: {
    label: 'Collections',
    builtIn: [
      { label: 'Winter 2026', href: '/WC26', photo: '/hero/phone-WC26.jpg' },
      { label: 'Season End Sale', href: '/SC26', photo: '/collection-banner-EOS.webp' },
      { label: 'Autumn 2026', href: '/AC26', photo: '/collection-banner-AC26.webp' },
      { label: 'Modest', href: '/MD', photo: '/collection-banner-MD.webp' },
      { label: 'Artisan', href: '/AT', photo: '/collection-banner-AT.webp' },
      { label: "Nabeeha's", href: '/NB', photo: '/collection-banner-NB.webp' },
    ],
  },
  sale: {
    label: 'Sale',
    href: '/SC26',
    photo: '/menu/sale.jpg',
    place: 'menu-sale',
  },
  shopAll: { label: 'Shop all pieces', href: '/shop' },
  story: { label: 'Our story', href: '/about' },
  questions: {
    label: 'Questions',
    footerLabel: 'Delivery, payment and sizes',
    href: `/#${QUESTIONS_ID}`,
  },
  contact: { label: 'Contact', href: '/contact' },
};

/** The four types of clothes, in the order the phone menu and the footer list them. */
export const TYPE_LINKS = [MENU.suits.three, MENU.suits.two, MENU.hijabs, MENU.kurtis];

/** Title template mirroring the live site: "<page> | Sufiyana Threads". */
export function pageTitle(title) {
  return title === SITE_NAME ? title : `${title} | ${SITE_NAME}`;
}
