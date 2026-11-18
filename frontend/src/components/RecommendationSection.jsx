import React, { useState, useEffect } from 'react';
import { Sparkles, Plus, ShoppingBag } from 'lucide-react';
import apiClient from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';
import { formatRupiah } from '../utils/format.js';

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
        // Silent fail: Sembunyikan section secara elegan bila gagal
        if (isMounted) setRecommendations([]);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [storeId]);

  // Jika loading atau tidak ada rekomendasi, sembunyikan section
  if (loading || recommendations.length === 0) {
    return null;
  }

  // Deskripsi ramah konsumen berdasarkan strategi rekomendasi AI
  const getStrategyDescription = (strategyKey) => {
    switch (strategyKey) {
      case 'ITEM_BASED_COSINE':
        return 'Dipilih berdasarkan keselarasan profil rasa & menu favorit pelanggan';
      case 'TRUNCATED_SVD':
        return 'Disesuaikan dengan pola selera & pesanan pelanggan Procura';
      case 'POPULARITY_FALLBACK':
      default:
        return 'Menu terpopuler dan paling sering dipesan minggu ini';
    }
  };

  return (
    <section className="mb-10 rounded-2xl bg-gradient-to-r from-amber-50/70 via-indigo-50/50 to-purple-50/60 border border-amber-200/60 p-5 sm:p-6 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
        <div>
          <div className="inline-flex items-center space-x-1.5 bg-amber-500 text-white text-xs font-bold px-2.5 py-1 rounded-full shadow-xs mb-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>✨ Rekomendasi Spesial Untuk Anda</span>
          </div>
          <p className="text-xs text-gray-600 sm:text-sm font-medium">
            {getStrategyDescription(strategy)}
          </p>
        </div>
      </div>

      {/* Grid Rekomendasi */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {recommendations.map((item) => (
          <div
            key={item.id}
            className="bg-white rounded-xl border border-amber-100/80 p-3.5 shadow-xs hover:shadow-md transition flex flex-col justify-between"
          >
            <div>
              <div className="relative aspect-4/3 w-full bg-slate-100 rounded-lg overflow-hidden mb-3">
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
                  <div className="w-full h-full flex items-center justify-center bg-indigo-50/60 text-indigo-400">
                    <ShoppingBag className="w-8 h-8" />
                  </div>
                )}
                {item.category && (
                  <span className="absolute top-2 left-2 bg-white/90 text-gray-800 text-[10px] font-bold px-1.5 py-0.5 rounded shadow-xs">
                    {item.category}
                  </span>
                )}
              </div>

              <h4 className="font-bold text-gray-900 text-sm line-clamp-1 mb-1" title={item.name}>
                {item.name}
              </h4>

              {item.taste_profile && (
                <p className="text-[11px] text-amber-700 bg-amber-50 inline-block px-1.5 py-0.5 rounded border border-amber-200/50 mb-2">
                  {item.taste_profile}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-gray-100 mt-2">
              <span className="font-bold text-indigo-600 text-sm">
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
                className="inline-flex items-center space-x-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-2.5 py-1.5 rounded-lg shadow-xs transition active:scale-95 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
