import React, { useState, useEffect, useRef } from 'react';
import { Plus, ShoppingBag, AlertCircle } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import { formatRupiah } from '../utils/format.js';
import apiClient from '../api/client.js';

export default function ProductCard({ product, storeId, onProductClick }) {
  const { addToCart } = useCart();
  const [imageError, setImageError] = useState(false);
  const cardRef = useRef(null);
  const viewLoggedRef = useRef(false);

  const effectiveStoreId = storeId || product?.store_id;
  const isOutOfStock =
    (product?.stock !== undefined && product?.stock <= 0) || product?.is_active === false;

  // Non-blocking Event Tracking: VIEW event saat kartu masuk viewport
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
            .catch(() => {
              // Non-blocking: Abaikan error logging interaction
            });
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

  // Helper styling badge profil rasa
  const renderTasteBadges = () => {
    if (!product?.taste_profile) return null;
    const tastes = product.taste_profile
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    return (
      <div className="flex flex-wrap gap-1 mt-1.5">
        {tastes.map((taste, index) => {
          const lower = taste.toLowerCase();
          let colorClass = 'bg-slate-100 text-slate-700 border-slate-200';
          if (lower.includes('pedas')) {
            colorClass = 'bg-rose-50 text-rose-700 border-rose-200';
          } else if (lower.includes('gurih')) {
            colorClass = 'bg-amber-50 text-amber-800 border-amber-200';
          } else if (lower.includes('manis')) {
            colorClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
          }

          return (
            <span
              key={index}
              className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${colorClass}`}
            >
              {taste}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div
      ref={cardRef}
      onClick={handleCardClick}
      className={`group bg-white rounded-xl border border-gray-200 overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between cursor-pointer relative ${
        isOutOfStock ? 'opacity-75' : ''
      }`}
    >
      {/* Gambar & Label Kategori */}
      <div className="relative aspect-4/3 w-full bg-slate-100 overflow-hidden">
        {product?.image_url && !imageError ? (
          <img
            src={product.image_url}
            alt={product.name}
            onError={() => setImageError(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-linear-to-br from-indigo-50 to-slate-100 text-gray-400 p-4">
            <ShoppingBag className="w-10 h-10 text-indigo-300 mb-1" />
            <span className="text-xs text-gray-500 font-medium text-center line-clamp-1">
              {product?.category || 'Menu Procura'}
            </span>
          </div>
        )}

        {/* Badge Kategori */}
        {product?.category && (
          <span className="absolute top-2.5 left-2.5 bg-white/90 backdrop-blur-xs text-gray-800 text-xs font-semibold px-2 py-0.5 rounded-md shadow-xs border border-gray-200/60">
            {product.category}
          </span>
        )}

        {/* Overlay jika Stok Habis */}
        {isOutOfStock && (
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center">
            <span className="bg-red-600 text-white text-xs font-bold px-3 py-1 rounded-full shadow-md flex items-center space-x-1">
              <AlertCircle className="w-3.5 h-3.5 mr-1" />
              Stok Habis
            </span>
          </div>
        )}
      </div>

      {/* Konten & Deskripsi */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <h3 className="font-bold text-gray-900 group-hover:text-indigo-600 transition text-base line-clamp-2 leading-snug">
            {product?.name}
          </h3>

          {product?.description && (
            <p className="text-xs text-gray-500 line-clamp-2 mt-1 leading-relaxed">
              {product.description}
            </p>
          )}

          {renderTasteBadges()}
        </div>

        {/* Harga & Tombol Tambah */}
        <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
          <div>
            <span className="text-xs text-gray-400 block font-normal">Harga</span>
            <span className="text-base font-extrabold text-indigo-700">
              {formatRupiah(product?.price)}
            </span>
          </div>

          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isOutOfStock}
            className={`inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition active:scale-95 ${
              isOutOfStock
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white hover:shadow-indigo-200 cursor-pointer'
            }`}
          >
            {!isOutOfStock && <Plus className="w-3.5 h-3.5" />}
            <span>{isOutOfStock ? 'Stok Habis' : 'Tambah'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
