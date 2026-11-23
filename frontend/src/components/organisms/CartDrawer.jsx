import React, { useEffect } from 'react';
import { X, Trash2, Plus, Minus, ShoppingBag, ArrowRight } from 'lucide-react';
import { useCart } from '../../context/CartContext.jsx';
import { formatRupiah } from '../../utils/format.js';

export default function CartDrawer({ isOpen, onClose, onCheckoutClick }) {
  const { items, totalCount, totalAmount, updateQuantity, removeFromCart, clearCart } = useCart();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true" aria-label="Keranjang Pesanan">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-stone-900/60 transition-opacity"
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div className="w-screen max-w-md bg-white border-l border-stone-200 flex flex-col animate-drawer-in">
          <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
            <div>
              <h2 className="text-base font-bold text-stone-900">Daftar Pesanan</h2>
              <p className="text-xs text-stone-600">
                {totalCount} menu di dalam keranjang
              </p>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-stone-500 hover:text-stone-800 hover:bg-stone-200/60 rounded transition cursor-pointer"
              aria-label="Tutup keranjang"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-10">
                <div className="w-14 h-14 bg-stone-100 text-stone-400 rounded-full flex items-center justify-center mb-3">
                  <ShoppingBag className="w-7 h-7" />
                </div>
                <h3 className="text-base font-semibold text-stone-900 mb-1">
                  Keranjang masih kosong
                </h3>
                <p className="text-xs text-stone-600 max-w-xs mb-5">
                  Pilih pizza, frozen food, atau menu minuman dari etalase untuk mulai memesan.
                </p>
                <button
                  onClick={onClose}
                  className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium px-4 py-2 rounded transition cursor-pointer"
                >
                  Lihat Menu
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-stone-200 space-y-3.5 divide-y-reverse">
                {items.map((item) => {
                  const isMaxReached =
                    item.max_stock !== undefined && item.quantity >= item.max_stock;

                  return (
                    <li key={item.id} className="pt-3.5 first:pt-0 flex items-start space-x-3">
                      <div className="w-14 h-14 rounded bg-stone-100 overflow-hidden shrink-0 border border-stone-200">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.target.style.display = 'none';
                            }}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-stone-400">
                            <ShoppingBag className="w-5 h-5" />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-1">
                          <h4 className="text-sm font-semibold text-stone-900 truncate" title={item.name}>
                            {item.name}
                          </h4>
                          <button
                            onClick={() => removeFromCart(item.id)}
                            className="text-stone-400 hover:text-red-700 transition p-1 cursor-pointer"
                            title="Hapus menu ini"
                            aria-label={`Hapus ${item.name} dari keranjang`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <p className="text-xs text-stone-600 mt-0.5">
                          {formatRupiah(item.price)}
                        </p>

                        <div className="flex items-center justify-between mt-2.5">
                          <div className="flex items-center border border-stone-300 rounded bg-stone-50">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="w-8 h-8 flex items-center justify-center text-stone-700 hover:bg-stone-200 rounded-l transition cursor-pointer"
                              aria-label={`Kurangi jumlah ${item.name}`}
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>

                            <span className="w-8 text-center text-xs font-semibold text-stone-900">
                              {item.quantity}
                            </span>

                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              disabled={isMaxReached}
                              className={`w-8 h-8 flex items-center justify-center rounded-r transition cursor-pointer ${
                                isMaxReached
                                  ? 'text-stone-300 cursor-not-allowed'
                                  : 'text-stone-700 hover:bg-stone-200'
                              }`}
                              aria-label={`Tambah jumlah ${item.name}`}
                              title={isMaxReached ? 'Stok maksimal tercapai' : ''}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <span className="text-sm font-bold text-stone-900">
                            {formatRupiah((Number(item.price) || 0) * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {items.length > 0 && (
            <div className="p-4 sm:p-5 border-t border-stone-200 bg-stone-50 space-y-3">
              <div className="flex items-center justify-between text-xs text-stone-600">
                <span>Total Pesanan</span>
                <span className="font-semibold text-stone-900">{totalCount} porsi/bungkus</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-stone-900">Subtotal</span>
                <span className="font-extrabold text-lg text-stone-900">
                  {formatRupiah(totalAmount)}
                </span>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={onCheckoutClick}
                  className="w-full min-h-[44px] flex items-center justify-center space-x-2 bg-amber-600 hover:bg-amber-700 text-white px-4 py-2.5 rounded font-semibold transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 tap-press"
                >
                  <span>Pesan Sekarang (WhatsApp)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={clearCart}
                  className="w-full text-center text-xs text-stone-500 hover:text-red-700 py-1 transition cursor-pointer"
                >
                  Kosongkan keranjang
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
