import React, { useState, useEffect } from 'react';
import { Plus, ShoppingBag } from 'lucide-react';
import apiClient from '../../api/client.js';
import { useCart } from '../../context/CartContext.jsx';
import { formatRupiah } from '../../utils/format.js';

export default function RecommendationSection({ storeId }) {
  const { addToCart } = useCart();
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
      <div className="mb-8 rounded-lg bg-stone-100/80 border border-stone-200 p-4 sm:p-5 skeleton-pulse">
        <div className="h-5 w-44 bg-stone-200 rounded mb-2" />
        <div className="h-3 w-64 bg-stone-200 rounded mb-4" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white rounded-lg border border-stone-200 p-3 h-48 flex flex-col justify-between">
              <div className="aspect-[4/3] w-full bg-stone-200 rounded mb-2" />
              <div className="h-4 w-3/4 bg-stone-200 rounded" />
              <div className="h-4 w-1/2 bg-stone-200 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (recommendations.length === 0) {
    return null;
  }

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

  return (
    <section className="mb-8 rounded-lg bg-stone-100/80 border border-stone-200 p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 mb-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-stone-900">
            Saran Menu Pendamping
          </h2>
          <p className="text-xs text-stone-600 mt-0.5">
            {getStrategyDescription(strategy)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {recommendations.map((item) => (
          <div
            key={item.id}
            className="bg-white rounded-lg border border-stone-200 p-3 flex flex-col justify-between"
          >
            <div>
              <div className="relative aspect-[4/3] w-full bg-stone-100 rounded overflow-hidden mb-2.5">
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                    onError={(e) => {
                      e.target.style.display = 'none';
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-stone-100 text-stone-400">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                )}
                {item.category && (
                  <span className="absolute top-2 left-2 bg-stone-900/80 text-white text-[10px] font-medium px-1.5 py-0.5 rounded">
                    {item.category}
                  </span>
                )}
              </div>

              <h3 className="font-semibold text-stone-900 text-sm line-clamp-1 mb-1" title={item.name}>
                {item.name}
              </h3>

              {item.taste_profile && (
                <p className="text-[11px] text-amber-900 bg-amber-50 inline-block px-1.5 py-0.5 rounded border border-amber-200 mb-2">
                  {item.taste_profile}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-2.5 border-t border-stone-100 mt-1">
              <span className="font-bold text-stone-900 text-sm">
                {formatRupiah(item.price)}
              </span>

              <button
                type="button"
                onClick={() =>
                  addToCart(
                    {
                      id: item.id,
                      name: item.name,
                      price: item.price,
                      image_url: item.image_url,
                      max_stock: 99,
                    },
                    storeId
                  )
                }
                className="min-h-[36px] inline-flex items-center space-x-1 bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium px-3 py-1.5 rounded transition focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer tap-press-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Pesan</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
