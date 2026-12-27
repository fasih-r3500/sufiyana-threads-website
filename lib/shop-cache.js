/**
 * How long the website reuses what it reads from the shop, and the tags that clear those saved
 * copies early. Every read wakes the shop's database and counts against its monthly transfer,
 * so reuse is long and the refresh route (app/api/revalidate) is what shows an edit sooner.
 * The reuse is the host's Data Cache: while the host pauses it, pages read the shop again at
 * each rebuild.
 * The pages keep their own shorter `revalidate`: Next.js saves only a 200 answer, so a page
 * built during an outage asks again when it is next rebuilt.
 */
export const REUSE_SECONDS = 60 * 60;

/** One product's reviews are asked for by one page each, at scattered times, so they are kept longer. */
export const PRODUCT_REVIEWS_REUSE_SECONDS = 24 * 60 * 60;

export const CACHE_TAGS = {
  catalog: 'shop-catalog',
  reviews: 'shop-reviews',
  bestSellers: 'shop-best-sellers',
  siteImages: 'shop-site-images',
};
