import ProductCard from '@/components/ProductCard/ProductCard';
import styles from './ProductBrowser.module.css';

// Three cards beside the 232 px filter column on desktop, two on phones.
const CARD_SIZES =
  '(max-width: 767px) calc(50vw - 20px), (min-width: 1280px) 303px, calc((100vw - 372px) / 3)';

/** Reusable shop piece grid: home ProductCards, three a row beside the filter column. */
export default function ProductGrid({ products = [] }) {
  return (
    <div className={styles.grid}>
      {products.map((product, index) => (
        <ProductCard
          key={product.sku ?? product.id}
          product={product}
          variant="home"
          sizes={CARD_SIZES}
          priority={index === 0}
        />
      ))}
    </div>
  );
}
