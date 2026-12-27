import { revalidateTag } from 'next/cache';
import { refreshAllowed } from '@/lib/refresh-secret';
import { CACHE_TAGS } from '@/lib/shop-cache';

/**
 * Clears every saved shop fetch, so reviews, best sellers and site photos show an edit at the
 * next page rebuild. A server instance already holding the product list keeps it for the rest
 * of its hour (see readStoreCatalog). Called with `Authorization: Bearer <REVALIDATE_SECRET>`.
 */
export async function POST(request) {
  if (!refreshAllowed(request.headers.get('authorization'), process.env.REVALIDATE_SECRET)) {
    return new Response(null, { status: 401 });
  }
  // Expired rather than marked stale: the caller has just saved, so a stale copy must not
  // be served once more while a new one is fetched.
  for (const tag of Object.values(CACHE_TAGS)) revalidateTag(tag, { expire: 0 });
  return Response.json({ revalidated: true });
}
