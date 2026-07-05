import { useEffect, useState } from 'react';
import { useParams } from 'wouter';
import styles from './CollectionDetail.module.css';
import Card from '@/components/Card/Card';
import Seo, { SITE_URL } from '@/components/Seo/Seo';
import { supabase } from '@/lib/supabase/client';
import { getImageUrl } from '@/lib/supabase/getImageURL';

const categories = ['All', '3-PIECE-SUIT', '2-PIECE-SUIT'];
const ITEMS_PER_PAGE = 8;

interface Product {
  id: string;
  image: string;
  category: string;
  collection_name: string;
  collection_id: string;
  name: string;
  rating: number;
  price: number;
}

export default function CollectionDetail() {
  const params = useParams<{ collection_id: string }>();
  const collectionId = params.collection_id;

  const [products, setProducts] = useState<Product[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [activeCategory, setActiveCategory] = useState('All');
  const [sortOption, setSortOption] = useState('name-asc');
  const [visibleCount, setVisibleCount] = useState(ITEMS_PER_PAGE);

  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      const { data, error } = await supabase
        .from('Products')
        .select('*')
        .eq('collection_id', collectionId);

      if (cancelled) return;

      if (error || !data || data.length === 0) {
        setNotFound(true);
        return;
      }

      const mapped: Product[] = data.map((p: any) => ({
        id: p.sku,
        image: getImageUrl(p.images?.[0]),
        category: p.category,
        collection_name: p.collection_name,
        collection_id: p.collection_id,
        name: p.name || p.sku,
        rating: p.rating || 0,
        price: p.price,
      }));

      setProducts(mapped);
    }

    loadProducts();

    return () => {
      cancelled = true;
    };
  }, [collectionId]);

  const filtered =
    activeCategory === 'All' ? products : products.filter((p) => p.category === activeCategory);

  const sorted = [...filtered].sort((a, b) => {
    if (sortOption === 'price-asc') {
      if (a.price === b.price) return a.name.localeCompare(b.name);
      return a.price - b.price;
    }
    if (sortOption === 'price-desc') {
      if (a.price === b.price) return a.name.localeCompare(b.name);
      return b.price - a.price;
    }
    if (sortOption === 'name-asc') return a.name.localeCompare(b.name);
    if (sortOption === 'name-desc') return b.name.localeCompare(a.name);
    return 0;
  });

  const visibleProducts = sorted.slice(0, visibleCount);
  const hasMore = visibleCount < sorted.length;

  const handleCategoryChange = (cat: string) => {
    setActiveCategory(cat);
    setVisibleCount(ITEMS_PER_PAGE);
  };

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSortOption(e.target.value);
    setVisibleCount(ITEMS_PER_PAGE);
  };

  const loadMore = () => {
    setVisibleCount((prev) => prev + ITEMS_PER_PAGE);
  };

  if (notFound) {
    return (
      <div className={styles.page}>
        <Seo
          title="Collection Not Found"
          description="This collection could not be found."
          path={`/${collectionId}`}
          noindex
        />
        Collection not found
      </div>
    );
  }

  const collectionName = products[0]?.collection_name || 'Collection';

  return (
    <div className={styles.page}>
      <Seo
        title={collectionName}
        description={`Shop the ${collectionName} collection at Sufiyana Threads — handcrafted Pakistani suits and clothing.`}
        path={`/${collectionId}`}
        image={products[0]?.image}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: collectionName,
          url: `${SITE_URL}/${collectionId}`,
        }}
      />
      <div className={styles.section}>
        <h2 className={styles.heading}>{collectionName}</h2>

        <div className={styles.controlsWrap}>
          <div className={styles.controlsSpacer}></div>

          <div className={styles.categories}>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => handleCategoryChange(cat)}
                className={`${styles.catBtn} ${activeCategory === cat ? styles.catActive : ''}`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className={styles.sortContainer}>
            <label htmlFor="sort" className={styles.sortLabel}>
              Sort By:{' '}
            </label>
            <select
              id="sort"
              value={sortOption}
              onChange={handleSortChange}
              className={styles.sortSelect}
            >
              <option value="name-asc">Alphabetical: A-Z</option>
              <option value="name-desc">Alphabetical: Z-A</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        <div className={styles.grid}>
          {visibleProducts.map((product) => (
            <Card
              key={product.id}
              id={product.id}
              image={product.image}
              category={product.category}
              collection_id={product.collection_id}
              name={product.name}
              rating={product.rating}
              price={product.price}
            />
          ))}
        </div>

        {hasMore && (
          <div className={styles.loadMoreWrap}>
            <button onClick={loadMore} className={styles.loadMoreBtn}>
              Load More
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
