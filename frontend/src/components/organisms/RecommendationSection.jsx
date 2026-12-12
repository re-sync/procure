import React, { useState, useEffect } from 'react';
import { ShoppingBag, Sparkles } from 'lucide-react';
import apiClient from '../../api/client.js';
import { useCart } from '../../context/CartContext.jsx';
import { formatRupiah } from '../../utils/format.js';
import { TasteChips, AddToCartButton } from './ProductCard.jsx';

const display = { fontFamily: "'Inter Tight', 'Inter', sans-serif" };

const getStrategyDescription = (strategyKey) => {
  switch (strategyKey) {
    case 'ITEM_BASED_COSINE':
      return 'Pilihan lauk dan menu pendamping yang cocok dengan selera pesanan.';
    case 'TRUNCATED_SVD':
      return 'Menu yang paling cocok dipadukan menurut kebiasaan pembeli.';
    case 'POPULARITY_FALLBACK':
    default:
      return 'Menu paling laris dan cepat habis minggu ini.';
  }
};

// Dark beige panel (same as the landing page panel, in both themes) with a soft warm light,
// so the AI suggestions stand apart from the regular menu below.
function Panel({ children, className = '' }) {
  return (
    <section
      className={`relative overflow-hidden rounded-[32px] bg-[#4A443B] p-5 text-[#FAF7F0] dark:bg-[#38332C] sm:p-7 ${className}`}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_90%_at_100%_0%,rgba(212,163,56,0.18)_0%,transparent_60%)]" />
      <div className="relative">{children}</div>
    </section>
  );
}

export default function RecommendationSection({ storeId, products }) {
  const { items, addToCart } = useCart();
  const [recommendations, setRecommendations] = useState([]);
  const [strategy, setStrategy] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!storeId) {
      setLoading(false);
      return;
    }
    let isMounted = true;

    apiClient
      .get(`/recommendations/${storeId}?k=4`)
      .then((res) => {
        if (!isMounted) return;
        const data = res.data;
        if (data && Array.isArray(data.recommendations) && data.recommendations.length > 0) {
          setRecommendations(data.recommendations.slice(0, 4));
          setStrategy(data.strategy_used || '');
        } else {
          setRecommendations([]);
        }
      })
      .catch(() => {
        if (isMounted) setRecommendations([]);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [storeId]);

  if (loading) {
    return (
      <Panel className="skeleton-pulse">
        <div className="mb-2 h-6 w-52 rounded-full bg-[#FAF7F0]/15" />
        <div className="mb-6 h-3 w-72 rounded-full bg-[#FAF7F0]/10" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-64 rounded-[24px] bg-[#FAF7F0]/10" />
          ))}
        </div>
      </Panel>
    );
  }

  const catalog = new Map(products.map((product) => [product.id, product]));
  const availableRecommendations = recommendations
    .map(({ id }) => catalog.get(id))
    .filter((product) => product?.stock > 0);
  if (availableRecommendations.length === 0) return null;

  return (
    <Panel>
      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F0]/10 px-2.5 py-1 text-[11px] font-semibold text-[#EBE2CC]">
            <Sparkles className="h-3.5 w-3.5" />
            Disarankan AI
          </span>
          <h2 className="text-2xl font-medium tracking-[-0.02em] sm:text-[28px]" style={display}>
            Saran Menu Pendamping
          </h2>
          <p className="mt-1 text-sm text-[#CFC6B1]">{getStrategyDescription(strategy)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {availableRecommendations.map((item) => (
          <div
            key={item.id}
            className="group flex flex-col overflow-hidden rounded-[24px] border border-line bg-card text-ink transition duration-300 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <div className="relative m-2 aspect-[4/3] overflow-hidden rounded-[18px] bg-page">
              {item.image_url ? (
                <img
                  src={item.image_url}
                  alt={item.name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.05] motion-reduce:group-hover:scale-100"
                  loading="lazy"
                  onError={(e) => {
                    e.target.style.display = 'none';
                  }}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-muted">
                  <ShoppingBag className="h-6 w-6" />
                </div>
              )}
              {item.category && (
                <span className="absolute left-2.5 top-2.5 rounded-full bg-[#1C1A17]/70 px-2.5 py-0.5 text-[10px] font-semibold text-[#FAF7F0] backdrop-blur">
                  {item.category}
                </span>
              )}
            </div>

            <div className="flex flex-1 flex-col justify-between px-3.5 pb-3.5 pt-1">
              <div>
                <h3 className="line-clamp-1 text-[15px] font-medium tracking-[-0.01em]" style={display} title={item.name}>
                  {item.name}
                </h3>
                <TasteChips tasteProfile={item.taste_profile} className="mt-2" />
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                <span className="text-base font-medium tracking-[-0.01em]" style={display}>
                  {formatRupiah(item.price)}
                </span>
                <AddToCartButton
                  onAdd={() => addToCart(item.id)}
                  disabled={(items.find(({ id }) => id === item.id)?.quantity ?? 0) >= item.stock}
                  disabledLabel="Stok maksimal"
                  className="min-h-[34px] min-w-[76px] px-3"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
