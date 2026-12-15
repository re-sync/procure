import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Plus, Check, ShoppingBag, AlertCircle } from 'lucide-react';
import { useCart } from '../../context/CartContext.jsx';
import { formatRupiah } from '../../utils/format.js';
import apiClient from '../../api/client.js';

const display = { fontFamily: "'Inter Tight', 'Inter', sans-serif" };
const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A7C9B]';

// Taste chips in palette colours: pedas = terracotta, gurih = amber, manis = green, others neutral.
export function TasteChips({ tasteProfile, className = '' }) {
  if (!tasteProfile) return null;
  const tastes = tasteProfile
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  const tone = (t) => {
    const lower = t.toLowerCase();
    if (lower.includes('pedas')) return 'border-[#C85A4B]/35 bg-[#C85A4B]/12 text-[#A94738] dark:text-[#E08A7D]';
    if (lower.includes('gurih')) return 'border-[#D4A338]/35 bg-[#D4A338]/15 text-[#9A7418] dark:text-[#E3BB5C]';
    if (lower.includes('manis')) return 'border-[#4E8752]/30 bg-[#4E8752]/12 text-[#3E7342] dark:text-[#8CC490]';
    return 'border-line bg-page text-muted';
  };
  return (
    <div className={`flex flex-wrap gap-1 ${className}`}>
      {tastes.map((taste, i) => (
        <span key={i} className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tone(taste)}`}>
          {taste}
        </span>
      ))}
    </div>
  );
}

// "Pesan" pill. Briefly turns into a green check after adding, so the shopper sees it worked.
export function AddToCartButton({ onAdd, disabled = false, disabledLabel = 'Habis', className = '' }) {
  const [added, setAdded] = useState(false);
  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(false), 1200);
    return () => clearTimeout(t);
  }, [added]);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (disabled) return;
        if (onAdd()) setAdded(true);
      }}
      className={`inline-flex min-h-[38px] min-w-[84px] items-center justify-center gap-1 rounded-full px-4 text-xs font-semibold transition ${focusRing} ${
        disabled
          ? 'cursor-not-allowed bg-line text-muted'
          : added
            ? 'bg-[#4E8752] text-[#FAF7F0] cursor-pointer'
            : 'bg-ink text-page hover:opacity-90 cursor-pointer tap-press'
      } ${className}`}
    >
      {disabled ? null : added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
      <span>{added ? 'Ditambah' : disabled ? disabledLabel : 'Pesan'}</span>
    </button>
  );
}

export default function ProductCard({ product, storeId, onProductClick, trackImpression = true }) {
  const { items, addToCart } = useCart();
  const [imageError, setImageError] = useState(false);
  const cardRef = useRef(null);
  const viewLoggedRef = useRef(false);

  const effectiveStoreId = storeId || product?.store_id;
  const isOutOfStock = (product?.stock !== undefined && product?.stock <= 0) || product?.is_active === false;
  const quantity = items.find((item) => item.id === product.id)?.quantity ?? 0;
  const isStockLimit = quantity >= product.stock;

  const logView = useCallback(() => {
    if (!product?.id || !effectiveStoreId || viewLoggedRef.current) return;
    viewLoggedRef.current = true;
    apiClient.post('/events', { store_id: effectiveStoreId, product_id: product.id, jenis: 'VIEW' })
      .catch((err) => console.debug('Gagal mencatat VIEW:', err?.message));
  }, [product?.id, effectiveStoreId]);

  useEffect(() => {
    if (!trackImpression || typeof window === 'undefined' || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && entry.intersectionRatio >= 0.2) {
          logView();
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );

    if (cardRef.current) observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, [logView, trackImpression]);

  const handleCardClick = () => {
    logView();
    if (onProductClick) onProductClick(product);
  };

  const handleAddToCart = () => {
    logView();
    return addToCart(product.id);
  };

  return (
    <article
      ref={cardRef}
      onClick={handleCardClick}
      className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-[28px] border border-line bg-card text-ink transition duration-300 hover:-translate-y-1 hover:shadow-[0_1px_2px_rgba(110,104,95,0.18),0_12px_24px_-8px_rgba(110,104,95,0.35)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
        isOutOfStock ? 'opacity-70' : ''
      }`}
    >
      {/* Photo */}
      <div className="relative m-2 aspect-[4/3] overflow-hidden rounded-[22px] bg-page">
        {product?.image_url && !imageError ? (
          <img
            src={product.image_url}
            alt={product.name}
            onError={() => setImageError(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.05] motion-reduce:group-hover:scale-100"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-4 text-muted">
            <ShoppingBag className="mb-1 h-8 w-8" />
            <span className="line-clamp-1 text-center text-xs font-medium">{product?.category || 'Menu Toko'}</span>
          </div>
        )}

        {product?.category && (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-[#1C1A17]/70 px-2.5 py-0.5 text-[11px] font-semibold text-[#FAF7F0] backdrop-blur">
            {product.category}
          </span>
        )}

        {isOutOfStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#1C1A17]/55 p-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#C85A4B] px-3 py-1 text-xs font-bold text-[#FAF7F0]">
              <AlertCircle className="h-3.5 w-3.5" />
              Habis Sementara
            </span>
          </div>
        )}
      </div>

      {/* Text */}
      <div className="flex flex-1 flex-col justify-between px-4 pb-4 pt-2">
        <div>
          <h3 className="line-clamp-2 text-base font-medium leading-snug tracking-[-0.01em]" style={display}>
            <button type="button" className={`text-left ${focusRing}`} aria-label={`Lihat detail ${product.name}`}>
              {product.name}
            </button>
          </h3>
          {product?.description && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{product.description}</p>}
          <TasteChips tasteProfile={product?.taste_profile} className="mt-2.5" />
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
          <div>
            <span className="block text-[11px] text-muted">Harga</span>
            <span className="text-lg font-medium tracking-[-0.02em]" style={display}>
              {formatRupiah(product?.price)}
            </span>
          </div>
          <AddToCartButton
            onAdd={handleAddToCart}
            disabled={isOutOfStock || isStockLimit}
            disabledLabel={isOutOfStock ? 'Habis' : 'Stok maksimal'}
          />
        </div>
      </div>
    </article>
  );
}
