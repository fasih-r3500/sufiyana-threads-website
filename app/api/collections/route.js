import { getCatalog } from '@/lib/catalog';
import { menuCollections, menuPhotos } from '@/lib/menu-collections';
import { getSiteImages } from '@/lib/site-images-request';

// Kept for a minute like the pages, so opening a menu never waits on the shop. Do not add
// `dynamic = 'force-static'`: it empties cookies(), and a staff preview would lose its token.
export const revalidate = 60;

/**
 * The collections the menus and the footer list, and the menu photos staff have published.
 * No collections while the shop cannot be read, and the browser then keeps its built-in list.
 */
export async function GET() {
  const [{ collections }, { images }] = await Promise.all([getCatalog(), getSiteImages()]);
  return Response.json({
    collections: menuCollections(collections, images),
    photos: menuPhotos(images),
  });
}
