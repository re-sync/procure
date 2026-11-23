import React from 'react';
import { Package, Edit2 } from 'lucide-react';
import Badge from '../atoms/Badge.jsx';
import Button from '../atoms/Button.jsx';
import ModalShell from '../molecules/ModalShell.jsx';
import { formatRupiah } from '../../utils/format.js';

export default function ProductDetailModal({ isOpen, onClose, product, onEdit }) {
  if (!product) return null;

  const stockVariant = product.stock > 5 ? 'emerald' : product.stock > 0 ? 'amber' : 'red';

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      titleId="product-detail-title"
      title={product.name}
      subtitle={`Kategori: ${product.category}`}
      closeAriaLabel="Tutup detail produk"
    >
      <div className="p-5 overflow-y-auto space-y-4 text-xs sm:text-sm">
        <div className="aspect-[4/3] w-full bg-stone-100 rounded-lg overflow-hidden border border-stone-200 flex items-center justify-center">
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center text-stone-400">
              <Package className="w-10 h-10 mb-1" />
              <span className="text-xs">Belum ada foto menu</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-100">
          <span className="text-lg font-bold text-stone-900">{formatRupiah(product.price)}</span>
          <div className="flex items-center gap-2">
            <Badge variant={stockVariant}>{product.stock} porsi</Badge>
            <Badge variant={product.is_active ? 'emerald' : 'neutral'}>
              {product.is_active ? 'Tampil di Etalase' : 'Disembunyikan'}
            </Badge>
          </div>
        </div>

        <div className="space-y-2.5 text-stone-700">
          <div>
            <p className="text-xs font-semibold text-stone-500">Deskripsi</p>
            <p className="mt-0.5 leading-relaxed">
              {product.description || 'Belum ada deskripsi menu.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="bg-stone-50 p-2.5 rounded border border-stone-200">
              <p className="text-[11px] font-semibold text-stone-500">Profil Rasa</p>
              <p className="mt-0.5 text-stone-900">{product.taste_profile || '-'}</p>
            </div>
            <div className="bg-stone-50 p-2.5 rounded border border-stone-200">
              <p className="text-[11px] font-semibold text-stone-500">Bahan Utama</p>
              <p className="mt-0.5 text-stone-900">{product.main_ingredients || '-'}</p>
            </div>
          </div>
        </div>

        <div className="flex justify-end space-x-2 pt-3 border-t border-stone-100">
          <Button variant="secondary" onClick={onClose}>
            Tutup
          </Button>
          {onEdit && (
            <Button
              variant="primary"
              onClick={() => {
                onClose();
                onEdit(product);
              }}
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit Menu</span>
            </Button>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
