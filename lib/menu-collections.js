import { collectionCardArt, orderedCollections, withSitePhotos } from './collections.js';
import { collectionDisplayName } from './display.js';

/** "Winter Collection 2026" reads "Winter 2026": the menus set these names under Collections. */
function shortName(name) {
  return name.replace(/\s*\bcollection\b/i, '').trim() || name;
}

/**
 * The shop's collections as menu links, in the Shop page's order and with its rule that a
 * collection without a card picture is not listed yet.
 */
export function menuCollections(collections, siteImages) {
  return orderedCollections(collections).flatMap((collection) => {
    const art = collectionCardArt(withSitePhotos(collection, siteImages));
    if (!art) return [];
    return [
      {
        label: shortName(collectionDisplayName(collection.id, collection.name)),
        href: collection.href,
        photo: art.src,
      },
    ];
  });
}
