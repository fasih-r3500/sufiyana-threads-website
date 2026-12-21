/**
 * Home page row sizes shared by the server data builder and the client rails.
 * A rail renders its first batch and grows by one batch as the reader scrolls
 * toward the end, up to the pool size the server fetched.
 */
export const FEATURED_SIZE = 4;
export const FEATURED_BATCH_SIZE = 4;
export const FEATURED_POOL_SIZE = 24;

export const COLLECTION_INITIAL_PIECES = 3;
export const COLLECTION_BATCH_SIZE = 3;
export const COLLECTION_POOL_SIZE = 24;
