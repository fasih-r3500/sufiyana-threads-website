import { useEffect, useState } from 'react';
import HomeComponent from '@/components/Home/Home';
import Collections from '@/components/Collections/Collections';
import Suits, { type Product } from '@/components/Suits/Suits';
import Seo, { SITE_NAME, SOCIAL_LINKS } from '@/components/Seo/Seo';
import { supabase } from '@/lib/supabase/client';
import { getImageUrl } from '@/lib/supabase/getImageURL';

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      const { data, error } = await supabase.from('Products').select('*');

      if (error) {
        console.error('Failed to load products:', error);
        return;
      }

      if (cancelled) return;

      const mapped: Product[] = (data || []).map((p: any) => ({
        id: p.sku,
        image: getImageUrl(p.images?.[0]),
        category: p.category,
        collection_name: p.collection_name,
        collection_id: p.collection_id,
        name: p.name || p.sku,
        rating: p.rating || 0,
        price: p.price || 0,
      }));

      setProducts(mapped);
    }

    loadProducts();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <Seo
        title={SITE_NAME}
        description="Shop Sufiyana Threads for handcrafted Pakistani clothing — embroidered suits, 2-piece and 3-piece sets, made by Pakistani artisans."
        path="/"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: SITE_NAME,
          url: 'https://sufiyanathreads.com',
          logo: 'https://sufiyanathreads.com/logo.png',
          sameAs: SOCIAL_LINKS,
        }}
      />
      <HomeComponent />
      <Collections />
      <Suits products={products} />
    </div>
  );
}
