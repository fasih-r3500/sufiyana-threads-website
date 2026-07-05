import { createClient } from '@supabase/supabase-js';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

const SITE_URL = 'https://sufiyanathreads.com';
const outDir = path.resolve(import.meta.dirname, '..', 'public');

const STATIC_ROUTES = ['/', '/shop', '/contact'];

function urlEntry(loc, changefreq = 'weekly', priority = '0.7') {
  return `  <url>\n    <loc>${loc}</loc>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
}

async function main() {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;

  const urls = STATIC_ROUTES.map((route) =>
    urlEntry(`${SITE_URL}${route}`, 'daily', route === '/' ? '1.0' : '0.8'),
  );

  if (!supabaseUrl || !supabaseAnonKey) {
    console.warn(
      '[generate-sitemap] Supabase credentials not found; generating sitemap with static routes only.',
    );
  } else {
    try {
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      const { data, error } = await supabase.from('Products').select('sku, collection_id');

      if (error) throw error;

      const collectionIds = new Set();
      for (const product of data || []) {
        if (product.collection_id) collectionIds.add(product.collection_id);
      }

      for (const collectionId of collectionIds) {
        urls.push(urlEntry(`${SITE_URL}/${collectionId}`, 'daily', '0.9'));
      }

      for (const product of data || []) {
        if (product.collection_id && product.sku) {
          urls.push(urlEntry(`${SITE_URL}/${product.collection_id}/${product.sku}`, 'weekly', '0.8'));
        }
      }
    } catch (err) {
      console.warn('[generate-sitemap] Failed to fetch products from Supabase, falling back to static routes only:', err.message);
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;

  await writeFile(path.join(outDir, 'sitemap.xml'), xml, 'utf-8');
  console.log(`[generate-sitemap] Wrote ${urls.length} URLs to public/sitemap.xml`);
}

main().catch((err) => {
  console.error('[generate-sitemap] Failed:', err);
  process.exit(1);
});
