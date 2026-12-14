import React, { useEffect, useState } from 'react';
import apiClient from '../../api/client.js';
import { useCart } from '../../context/CartContext.jsx';
import ProductCard from './ProductCard.jsx';

function ProductHighlights({ storeId, products, onProductClick, popular = false }) {
  const { items } = useCart();
  const [result, setResult] = useState(null);
  const title = popular ? 'Terpopuler' : 'Rekomendasi untuk Anda';
  const titleId = popular ? 'popular-menu-heading' : 'recommendations-heading';

  useEffect(() => {
    const controller = new AbortController();
    const path = `/recommendations/${storeId}${popular ? '/popular' : ''}`;

    apiClient.get(path, { params: { k: 4 }, signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResult(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult(null);
      });

    return () => controller.abort();
  }, [storeId, popular]);

  if (!popular && result?.strategy_used === 'POPULARITY_FALLBACK') return null;

  const catalog = new Map(products.map((product) => [product.id, product]));
  const cartIds = new Set(items.map(({ id }) => id));
  const highlights = (result?.recommendations || [])
    .map(({ id }) => catalog.get(id))
    .filter((product) => product?.stock > 0 && (popular || !cartIds.has(product.id)));

  if (!highlights.length) return null;

  return (
    <section
      aria-labelledby={titleId}
      className={popular ? 'space-y-4' : 'space-y-4 rounded-[32px] bg-[#4A443B] p-4 text-[#FAF7F0] dark:bg-[#38332C] sm:p-6'}
    >
      <h2 id={titleId} className="text-2xl font-medium tracking-tight">{title}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {highlights.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            storeId={storeId}
            onProductClick={onProductClick}
            trackImpression={false}
          />
        ))}
      </div>
    </section>
  );
}

export default function RecommendationSection(props) {
  return (
    <>
      <ProductHighlights {...props} />
      <ProductHighlights {...props} popular />
    </>
  );
}
