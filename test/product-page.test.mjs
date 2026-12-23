import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const fixture = JSON.parse(
  await readFile(new URL('../data/fixtures/catalog.json', import.meta.url), 'utf8'),
);

const {
  CARE_LINE,
  COLOURS_LINE,
  FABRIC_VARIATION_LINE,
  LENGTH_LINE,
  DESCRIPTION_STORAGE_KEY,
  DESCRIPTION_INIT_SCRIPT,
  descriptionParagraphs,
  disclaimerLines,
  deliveryAndPayment,
  deliverySummary,
  gallerySlides,
  garmentLines,
  isDupattaOnly,
  isMadeToOrderPiece,
  moreFromCollection,
  pieceTypeLabel,
  productVideo,
  descriptionStorage,
  readDescriptionOpen,
  stockLabel,
  writeDescriptionOpen,
  youtubeEmbedUrl,
  youtubeVideoId,
} = await import('../lib/product-page.js');

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
  };
}

describe('product page garment details (ST-60 fabric and embroidery rule)', () => {
  test('fabric and embroidery come from metadata.product_details and pieces from product type', () => {
    const lines = garmentLines({
      details: {
        fabric: 'Velvet Silk',
        embroidery: 'Pakka Tanka and hand embroidery',
      },
      productType: '3-Piece Suit',
    });
    assert.deepEqual(lines, [
      { label: 'Fabric', value: 'Velvet Silk' },
      { label: 'Embroidery', value: 'Pakka Tanka and hand embroidery' },
      { label: 'Pieces', value: '3-piece suit' },
    ]);
  });

  test('only lines a piece has are shown, and no lines means no row', () => {
    assert.deepEqual(garmentLines({ details: { fabric: '  ', embroidery: 'Aari' }, productType: '' }), [
      { label: 'Embroidery', value: 'Aari' },
    ]);
    assert.deepEqual(garmentLines({ details: { fabric: '', embroidery: '' }, productType: '' }), []);
    assert.deepEqual(garmentLines({}), []);
  });

  test('product type labels read as garment names', () => {
    assert.equal(pieceTypeLabel('3-Piece Suit'), '3-piece suit');
    assert.equal(pieceTypeLabel('3-PIECE-SUIT'), '3-piece suit');
    assert.equal(pieceTypeLabel(' 2-Piece Suit '), '2-piece suit');
    assert.equal(pieceTypeLabel(''), '');
  });

  test('non-suit product types never become a Pieces line', () => {
    assert.equal(pieceTypeLabel('DUPATTA'), '');
    assert.equal(pieceTypeLabel('KURTI'), '');
    assert.equal(pieceTypeLabel('HIJAB'), '');
    assert.deepEqual(
      garmentLines({ details: { fabric: 'Chiffon', embroidery: '' }, productType: 'DUPATTA' }),
      [{ label: 'Fabric', value: 'Chiffon' }],
    );
    assert.deepEqual(
      garmentLines({ details: { fabric: '', embroidery: '' }, productType: 'KURTI' }),
      [],
    );
  });
});

describe('product page disclaimer (captain asked for the fabric line)', () => {
  test('four lines in the approved wording', () => {
    assert.deepEqual(disclaimerLines({ dupattaOnly: false }), [
      'Dry clean and steam iron only',
      'Colours may look slightly different on your screen',
      'Fabric pattern, laces, patchwork and handmade details may vary',
      'Shirt length varies by design',
    ]);
    assert.equal(CARE_LINE, 'Dry clean and steam iron only');
    assert.equal(COLOURS_LINE, 'Colours may look slightly different on your screen');
    assert.equal(FABRIC_VARIATION_LINE, 'Fabric pattern, laces, patchwork and handmade details may vary');
    assert.equal(LENGTH_LINE, 'Shirt length varies by design');
  });

  test('a dupatta-only piece hides the shirt length line and keeps the other three', () => {
    assert.deepEqual(disclaimerLines({ dupattaOnly: true }), [
      'Dry clean and steam iron only',
      'Colours may look slightly different on your screen',
      'Fabric pattern, laces, patchwork and handmade details may vary',
    ]);
    assert.equal(isDupattaOnly({ category: 'DUPATTA', subtitle: 'Embroidered silk dupatta' }), true);
    assert.equal(
      isDupattaOnly({ category: 'DUPATTA', subtitle: 'Beige paisley cotton silk hijab' }),
      true,
    );
    assert.equal(isDupattaOnly({ category: '3-PIECE-SUIT', subtitle: 'Silk 3-piece suit' }), false);
  });
});

describe('product page delivery and payment copy (ST-60 plan wording)', () => {
  test('free threshold switches the summary and the Rest of Pakistan line', () => {
    assert.equal(deliverySummary(22500), 'Free delivery anywhere in Pakistan');
    assert.equal(deliverySummary(20000), 'Free delivery anywhere in Pakistan');
    assert.equal(deliverySummary(19999), 'Free in Karachi');
    const high = deliveryAndPayment({ price: 22500, madeToOrder: false });
    assert.equal(high.delivery[1].detail, 'Free on this piece. Orders under PKR 20,000 pay PKR 500.');
    assert.equal(high.delivery.some((row) => row.term === 'When'), false);
    const low = deliveryAndPayment({ price: 13500, madeToOrder: true });
    assert.equal(low.delivery[1].detail, 'PKR 500, free on orders of PKR 20,000 or more.');
    assert.equal(low.delivery.find((row) => row.term === 'When').detail, 'Made for you and sent in 2 to 3 weeks. We email you when it ships.');
  });

  test('payment rows and the nothing-charged note are present', () => {
    const copy = deliveryAndPayment({ price: 22500 });
    assert.deepEqual(copy.payment, [
      { term: 'Cash on delivery', detail: 'Karachi addresses only.' },
      {
        term: 'Bank transfer',
        detail: 'Anywhere. Send the transfer screenshot on WhatsApp and we confirm your order.',
      },
    ]);
    assert.equal(copy.note, 'Nothing is charged automatically.');
    assert.equal(copy.delivery[2].detail, 'UK, USA, Canada, Qatar, UAE and more. We quote the courier rate on WhatsApp.');
  });
});

describe('product page description (captain: title line never bold)', () => {
  test('Markdown heading and bold markers become plain paragraph lines', () => {
    const paragraphs = descriptionParagraphs(
      '# Deep Salmon Red and Golden Embroidered Velvet Silk Suit\n\n**Fabric**: Premium Silk\n**Embroidery**: Pakka Tanka\n\nHandcrafted with care.',
    );
    assert.deepEqual(paragraphs, [
      'Deep Salmon Red and Golden Embroidered Velvet Silk Suit',
      'Fabric: Premium Silk\nEmbroidery: Pakka Tanka',
      'Handcrafted with care.',
    ]);
  });

  test('a plain title line such as Sardi ke Rang stays an ordinary first paragraph', () => {
    assert.deepEqual(
      descriptionParagraphs(
        'Sardi ke Rang – Champagne Beige Meets Midnight Black\n\nA timeless contrast of warm champagne beige and deep midnight black.',
      ),
      [
        'Sardi ke Rang – Champagne Beige Meets Midnight Black',
        'A timeless contrast of warm champagne beige and deep midnight black.',
      ],
    );
    assert.deepEqual(descriptionParagraphs('   \n\n '), []);
  });
});

describe('description open memory across pieces (captain asked for it)', () => {
  test('first visit is closed; open and closed choices are saved and read back', () => {
    const storage = memoryStorage();
    assert.equal(readDescriptionOpen(storage), false);
    writeDescriptionOpen(storage, true);
    assert.equal(storage.getItem(DESCRIPTION_STORAGE_KEY), '1');
    assert.equal(readDescriptionOpen(storage), true);
    writeDescriptionOpen(storage, false);
    assert.equal(readDescriptionOpen(storage), false);
  });

  test('storage that throws stays closed and writes nothing', () => {
    const broken = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('blocked');
      },
    };
    assert.equal(readDescriptionOpen(broken), false);
    assert.doesNotThrow(() => writeDescriptionOpen(broken, true));
    assert.equal(readDescriptionOpen(null), false);
  });

  test('a throwing localStorage getter stays closed and writes nothing', () => {
    const host = {};
    Object.defineProperty(host, 'localStorage', {
      get() {
        throw new Error('blocked');
      },
    });
    const storage = descriptionStorage(host);
    assert.equal(storage, null);
    assert.equal(readDescriptionOpen(storage), false);
    assert.doesNotThrow(() => writeDescriptionOpen(storage, true));
    assert.equal(descriptionStorage(null), null);
  });

  test('the pre-paint script opens the row when the saved choice is open and leaves it closed otherwise', () => {
    function runScript(stored) {
      const attrs = new Map();
      const row = {
        setAttribute: (name, value) => attrs.set(name, value),
        getAttribute: (name) => attrs.get(name) ?? null,
      };
      const context = {
        window: {
          localStorage: {
            getItem: (key) => (key === DESCRIPTION_STORAGE_KEY ? stored : null),
          },
        },
        document: {
          getElementById: (id) => (id === 'product-description-row' ? row : null),
        },
      };
      vm.runInNewContext(DESCRIPTION_INIT_SCRIPT, context);
      return row.getAttribute('data-open');
    }

    assert.equal(runScript('1'), 'true');
    assert.equal(runScript('0'), null);
    assert.equal(runScript(null), null);
    assert.doesNotThrow(() =>
      vm.runInNewContext(DESCRIPTION_INIT_SCRIPT, {
        window: { localStorage: { getItem: () => { throw new Error('blocked'); } } },
        document: { getElementById: () => null },
      }),
    );
  });
});

describe('product video (captain: videos on the product page)', () => {
  test('metadata video_url and video_poster_url become a slide second in the gallery', () => {
    const video = productVideo({
      videoUrl: 'https://media.sufiyanathreads.com/videos/st-wc26-014.mp4',
      videoPosterUrl: 'https://media.sufiyanathreads.com/videos/st-wc26-014.jpg',
      images: ['a.jpg', 'b.jpg', 'c.jpg'],
    });
    assert.equal(video.position, 1);
    assert.equal(video.poster, 'https://media.sufiyanathreads.com/videos/st-wc26-014.jpg');
    assert.equal(video.embedUrl, null);
    const slides = gallerySlides(['a.jpg', 'b.jpg', 'c.jpg'], video);
    assert.deepEqual(
      slides.map((slide) => (slide.type === 'video' ? 'video' : slide.src)),
      ['a.jpg', 'video', 'b.jpg', 'c.jpg'],
    );
  });

  test('without a cover the second photo is the cover, and no metadata means no slide', () => {
    const video = productVideo({
      videoUrl: 'https://media.sufiyanathreads.com/videos/clip.mp4',
      images: ['first.jpg', 'second.jpg'],
    });
    assert.equal(video.poster, 'second.jpg');
    assert.equal(productVideo({ images: ['first.jpg'] }), null);
    assert.deepEqual(gallerySlides(['first.jpg', 'second.jpg'], null), [
      { type: 'photo', src: 'first.jpg', index: 0 },
      { type: 'photo', src: 'second.jpg', index: 1 },
    ]);
  });

  test('a YouTube link is recognised and embedded through the privacy-enhanced player', () => {
    assert.equal(youtubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
    assert.equal(youtubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=3'), 'dQw4w9WgXcQ');
    assert.equal(
      youtubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ'),
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&playsinline=1',
    );
    assert.equal(youtubeEmbedUrl('https://media.sufiyanathreads.com/clip.mp4'), null);
  });
});

describe('product page state and collection row', () => {
  test('made-to-order at zero stock is the two-button state; in-stock backorder is not', () => {
    assert.equal(isMadeToOrderPiece({ madeToOrder: true, stock: 0, soldOut: false }), true);
    assert.equal(isMadeToOrderPiece({ madeToOrder: true, stock: 5, soldOut: false }), false);
    assert.equal(isMadeToOrderPiece({ madeToOrder: false, stock: 0, soldOut: true }), false);
    assert.equal(stockLabel({ madeToOrder: true, stock: 0, soldOut: false }), 'Made to order');
    assert.equal(stockLabel({ stock: 2, lowStock: true }), '2 left');
    assert.equal(stockLabel({ stock: 9 }), 'In stock');
  });

  test('more from the collection shows up to four other pieces from the same collection', () => {
    const current = fixture.products.find((entry) => entry.metadata.source_sku === 'ST-NB-001');
    const catalogProducts = fixture.products.map((entry) => ({
      sku: entry.metadata.source_sku,
      collectionId: entry.metadata.collection_id,
    }));
    const currentView = { sku: 'ST-NB-001', collectionId: 'NB' };
    const more = moreFromCollection({ product: currentView, products: catalogProducts });
    assert.deepEqual(more.map((entry) => entry.sku), ['ST-NB-002']);
    assert.ok(current);
    const wide = [
      currentView,
      ...Array.from({ length: 6 }, (_, i) => ({ sku: `ST-NB-10${i}`, collectionId: 'NB' })),
      { sku: 'ST-WC26-014', collectionId: 'WC26' },
    ];
    assert.deepEqual(
      moreFromCollection({ product: currentView, products: wide }).map((entry) => entry.sku),
      ['ST-NB-100', 'ST-NB-101', 'ST-NB-102', 'ST-NB-103'],
    );
  });
});

describe('store view model passes the new product metadata fields', async () => {
  const { catalogFromStore } = await import('../lib/store.js');

  test('product_details, product type and video metadata reach the page model', () => {
    const payload = structuredClone(fixture);
    const zaitoon = payload.products.find((entry) => entry.metadata.source_sku === 'ST-NB-001');
    zaitoon.metadata.product_details = {
      color: 'Olive green',
      fabric: 'Premium Silk',
      embroidery: 'Pakka Tanka, Moti Dana and Spring Tanka',
      additional_notes: 'Free-size silhouette',
    };
    zaitoon.metadata.video_url = 'https://media.sufiyanathreads.com/videos/st-nb-001.mp4';
    zaitoon.metadata.video_poster_url = 'https://media.sufiyanathreads.com/videos/st-nb-001.jpg';
    const view = catalogFromStore(payload).products.find((entry) => entry.sku === 'ST-NB-001');
    assert.deepEqual(view.garmentDetails, {
      fabric: 'Premium Silk',
      embroidery: 'Pakka Tanka, Moti Dana and Spring Tanka',
    });
    assert.equal(view.productType, '2-PIECE-SUIT');
    assert.equal(view.videoUrl, 'https://media.sufiyanathreads.com/videos/st-nb-001.mp4');
    assert.equal(view.videoPosterUrl, 'https://media.sufiyanathreads.com/videos/st-nb-001.jpg');
  });

  test('a product with no product_details gets empty strings and no video', () => {
    const view = catalogFromStore(structuredClone(fixture)).products.find(
      (entry) => entry.sku === 'ST-SC26-051',
    );
    assert.deepEqual(view.garmentDetails, { fabric: '', embroidery: '' });
    assert.equal(view.videoUrl, '');
    assert.equal(view.videoPosterUrl, '');
  });
});
