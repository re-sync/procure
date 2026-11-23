import React, { useState, useEffect, useRef } from 'react';
import { Plus, ShoppingBag, AlertCircle } from 'lucide-react';
import { useCart } from '../../context/CartContext.jsx';
import { formatRupiah } from '../../utils/format.js';
import apiClient from '../../api/client.js';

export default function ProductCard({ product, storeId, onProductClick }) {
  const { addToCart } = useCart();
  const [imageError, setImageError] = useState(false);
  const cardRef = useRef(null);
  const viewLoggedRef = useRef(false);

  const effectiveStoreId = storeId || product?.store_id;
  const isOutOfStock =
    (product?.stock !== undefined && product?.stock <= 0) || product?.is_active === false;

  useEffect(() => {
    if (!product?.id || !effectiveStoreId || viewLoggedRef.current) return;
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry && entry.isIntersecting && !viewLoggedRef.current) {
          viewLoggedRef.current = true;
          apiClient
            .post('/events', {
              store_id: effectiveStoreId,
              product_id: product.id,
              jenis: 'VIEW',
            })
            .catch(() => {});
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );

    if (cardRef.current) {
      observer.observe(cardRef.current);
    }

    return () => observer.disconnect();
  }, [product?.id, effectiveStoreId]);

  const handleCardClick = () => {
    if (!viewLoggedRef.current && product?.id && effectiveStoreId) {
      viewLoggedRef.current = true;
      apiClient
        .post('/events', {
          store_id: effectiveStoreId,
          product_id: product.id,
          jenis: 'VIEW',
        })
        .catch(() => {});
    }
    if (onProductClick) {
      onProductClick(product);
    }
  };

  const handleAddToCart = (e) => {
    e.stopPropagation();
    if (isOutOfStock) return;

    addToCart(
      {
        id: product.id,
        name: product.name,
        price: product.price,
        image_url: product.image_url,
        max_stock: product.stock ?? product.max_stock,
      },
      effectiveStoreId
    );
  };

  const renderTasteBadges = () => {
    if (!product?.taste_profile) return null;
    const tastes = product.taste_profile
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    return (
      <div className="flex flex-wrap gap-1 mt-2">
        {tastes.map((taste, index) => {
          const lower = taste.toLowerCase();
          let colorClass = 'bg-stone-100 text-stone-700 border-stone-200';
          if (lower.includes('pedas')) {
            colorClass = 'bg-red-50 text-red-700 border-red-200';
          } else if (lower.includes('gurih')) {
            colorClass = 'bg-amber-50 text-amber-900 border-amber-200';
          } else if (lower.includes('manis')) {
            colorClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
          }

          return (
            <span
              key={index}
              className={`text-[11px] font-medium px-2 py-0.5 rounded border ${colorClass}`}
            >
              {taste}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <article
      ref={cardRef}
      onClick={handleCardClick}
      className={`group bg-white rounded-lg border border-stone-200 hover:border-amber-400 overflow-hidden transition-colors flex flex-col justify-between cursor-pointer relative ${
        isOutOfStock ? 'opacity-70 bg-stone-50' : ''
      }`}
    >
      <div className="relative aspect-[4/3] w-full bg-stone-100 overflow-hidden">
        {product?.image_url && !imageError ? (
          <img
            src={product.image_url}
            alt={product.name}
            onError={() => setImageError(true)}
            className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-200"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-stone-100 text-stone-400 p-4">
            <ShoppingBag className="w-8 h-8 text-stone-400 mb-1" />
            <span className="text-xs text-stone-600 font-medium text-center line-clamp-1">
              {product?.category || 'Menu Toko'}
            </span>
          </div>
        )}

        {product?.category && (
          <span className="absolute top-2 left-2 bg-stone-900/80 text-white text-[11px] font-medium px-2 py-0.5 rounded">
            {product.category}
          </span>
        )}

        {isOutOfStock && (
          <div className="absolute inset-0 bg-stone-900/50 flex items-center justify-center p-2">
            <span className="bg-red-700 text-white text-xs font-bold px-2.5 py-1 rounded inline-flex items-center space-x-1">
              <AlertCircle className="w-3.5 h-3.5 mr-1" />
              Habis Sementara
            </span>
          </div>
        )}
      </div>

      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between">
        <div>
          <h3 className="font-semibold text-stone-900 group-hover:text-amber-700 transition-colors text-sm sm:text-base line-clamp-2 leading-snug">
            {product?.name}
          </h3>

          {product?.description && (
            <p className="text-xs text-stone-600 line-clamp-2 mt-1 leading-relaxed">
              {product.description}
            </p>
          )}

          {renderTasteBadges()}
        </div>

        <div className="mt-3 pt-2.5 border-t border-stone-100 flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] text-stone-500 block">Harga</span>
            <span className="text-sm sm:text-base font-bold text-stone-900">
              {formatRupiah(product?.price)}
            </span>
          </div>

          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isOutOfStock}
            className={`min-h-[38px] min-w-[76px] inline-flex items-center justify-center space-x-1 px-3 py-1.5 rounded text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-1 ${
              isOutOfStock
                ? 'bg-stone-200 text-stone-500 cursor-not-allowed'
                : 'bg-amber-600 hover:bg-amber-700 text-white cursor-pointer tap-press'
            }`}
          >
            {!isOutOfStock && <Plus className="w-3.5 h-3.5" />}
            <span>{isOutOfStock ? 'Habis' : 'Pesan'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
