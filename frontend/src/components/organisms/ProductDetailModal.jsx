import React from 'react';
import { Package, Edit2 } from 'lucide-react';
import { ThemedModal, btnSolid, btnOutline, display } from '../molecules/ThemedModal.jsx';
import { AddToCartButton, TasteChips } from './ProductCard.jsx';
import { formatRupiah } from '../../utils/format.js';

const chip = {
  success: 'border-[#4E8752]/30 bg-[#4E8752]/12 text-[#3E7342] dark:text-[#8CC490]',
  warning: 'border-[#D4A338]/35 bg-[#D4A338]/15 text-[#9A7418] dark:text-[#E3BB5C]',
  error: 'border-[#C85A4B]/35 bg-[#C85A4B]/12 text-[#A94738] dark:text-[#E08A7D]',
  neutral: 'border-line bg-card text-muted',
};

export default function ProductDetailModal({ isOpen, onClose, product, onEdit, onAdd, cartQuantity = 0 }) {
  if (!product) return null;
  const stockTone = product.stock > 5 ? 'success' : product.stock > 0 ? 'warning' : 'error';

  return (
    <ThemedModal
      isOpen={isOpen}
      onClose={onClose}
      titleId="product-detail-title"
      title={product.name}
      subtitle={`Kategori: ${product.category}`}
      closeAriaLabel="Tutup detail produk"
    >
      <div className="space-y-5 px-6 pb-6 pt-2 text-sm">
        <div className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-3xl border border-line bg-card">
          {product.image_url ? (
            <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex flex-col items-center text-muted">
              <Package className="mb-1 h-10 w-10" />
              <span className="text-xs">Belum ada foto menu</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
          <span className="text-[28px] font-medium leading-none tracking-[-0.03em]" style={display}>
            {formatRupiah(product.price)}
          </span>
          <div className="flex items-center gap-2">
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${chip[stockTone]}`}>{product.stock} porsi</span>
            {!onAdd && (
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${chip[product.is_active ? 'success' : 'neutral']}`}>
                {product.is_active ? 'Tampil di Etalase' : 'Disembunyikan'}
              </span>
            )}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-muted">Deskripsi</p>
          <p className="mt-1 leading-relaxed">{product.description || 'Belum ada deskripsi menu.'}</p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-3xl border border-line bg-card p-4">
            <p className="text-[11px] font-semibold text-muted">Profil Rasa</p>
            {product.taste_profile ? <TasteChips tasteProfile={product.taste_profile} className="mt-2" /> : <p className="mt-1">-</p>}
          </div>
          <div className="rounded-3xl border border-line bg-card p-4">
            <p className="text-[11px] font-semibold text-muted">Bahan Utama</p>
            <p className="mt-1">{product.main_ingredients || '-'}</p>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <button type="button" onClick={onClose} className={btnOutline}>
            Tutup
          </button>
          {onAdd && (
            <AddToCartButton
              key={product.id}
              onAdd={() => onAdd(product.id)}
              disabled={cartQuantity >= product.stock}
              disabledLabel={product.stock === 0 ? 'Habis' : 'Stok maksimal'}
            />
          )}
          {onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(product);
              }}
              className={btnSolid}
            >
              <Edit2 className="h-4 w-4" />
              Edit Menu
            </button>
          )}
        </div>
      </div>
    </ThemedModal>
  );
}
