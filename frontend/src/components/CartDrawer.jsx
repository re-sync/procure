import React, { useEffect } from 'react';
import { X, Trash2, Plus, Minus, ShoppingCart, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import { formatRupiah } from '../utils/format.js';

export default function CartDrawer({ isOpen, onClose, onCheckoutClick }) {
  const { items, totalCount, totalAmount, updateQuantity, removeFromCart, clearCart } = useCart();

  // Tutup drawer saat tombol Escape ditekan
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Kunci scroll body saat drawer terbuka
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
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        aria-hidden="true"
      />

      {/* Drawer Container */}
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col transform transition-transform ease-in-out duration-300 animate-in slide-in-from-right">
          {/* Header */}
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-slate-50/80">
            <div className="flex items-center space-x-2.5">
              <div className="bg-indigo-600 text-white p-2 rounded-lg">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-gray-900">Keranjang Belanja</h2>
                <p className="text-xs text-gray-500 font-medium">
                  {totalCount} {totalCount === 1 ? 'item' : 'item'} terpilih
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-200/60 rounded-lg transition cursor-pointer"
              aria-label="Tutup keranjang"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body: Daftar Item atau Empty State */}
          <div className="flex-1 overflow-y-auto p-6">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <div className="w-20 h-20 bg-indigo-50 text-indigo-500 rounded-full flex items-center justify-center mb-4">
                  <ShoppingCart className="w-10 h-10" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 mb-1">
                  Keranjang Belanja Kosong
                </h3>
                <p className="text-sm text-gray-500 max-w-xs mb-6">
                  Belum ada menu yang ditambahkan. Silakan pilih menu lezat favorit Anda dari katalog.
                </p>
                <button
                  onClick={onClose}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-5 py-2.5 rounded-lg shadow-sm transition cursor-pointer"
                >
                  Mulai Belanja
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-gray-100 space-y-4 divide-y-reverse">
                {items.map((item) => {
                  const isMaxReached =
                    item.max_stock !== undefined && item.quantity >= item.max_stock;

                  return (
                    <li key={item.id} className="pt-4 first:pt-0 flex items-start space-x-4">
                      {/* Thumbnail */}
                      <div className="w-16 h-16 rounded-lg bg-slate-100 overflow-hidden shrink-0 border border-gray-200/60">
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
                          <div className="w-full h-full flex items-center justify-center text-gray-400">
                            <ShoppingCart className="w-6 h-6" />
                          </div>
                        )}
                      </div>

                      {/* Detail & Pengatur Kuantitas */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-bold text-gray-900 truncate" title={item.name}>
                            {item.name}
                          </h4>
                          <button
                            onClick={() => removeFromCart(item.id)}
                            className="text-gray-400 hover:text-red-600 transition p-1 cursor-pointer"
                            title="Hapus dari keranjang"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <p className="text-xs text-gray-500 mt-0.5">
                          {formatRupiah(item.price)}
                        </p>

                        <div className="flex items-center justify-between mt-3">
                          {/* Pengatur Kuantitas */}
                          <div className="flex items-center space-x-1.5 border border-gray-200 rounded-lg p-0.5 bg-gray-50">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="w-7 h-7 flex items-center justify-center text-gray-600 hover:text-gray-900 hover:bg-white rounded transition cursor-pointer"
                              aria-label="Kurangi kuantitas"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>

                            <span className="w-7 text-center text-xs font-bold text-gray-800">
                              {item.quantity}
                            </span>

                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              disabled={isMaxReached}
                              className={`w-7 h-7 flex items-center justify-center rounded transition cursor-pointer ${
                                isMaxReached
                                  ? 'text-gray-300 cursor-not-allowed'
                                  : 'text-gray-600 hover:text-gray-900 hover:bg-white'
                              }`}
                              aria-label="Tambah kuantitas"
                              title={isMaxReached ? 'Maksimal stok tercapai' : ''}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Subtotal Item */}
                          <span className="text-sm font-bold text-indigo-700">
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

          {/* Footer: Ringkasan Total & CTA */}
          {items.length > 0 && (
            <div className="p-6 border-t border-gray-200 bg-slate-50/80 space-y-4">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>Total Item</span>
                <span className="font-semibold text-gray-700">{totalCount} item</span>
              </div>

              <div className="flex items-center justify-between text-base">
                <span className="font-bold text-gray-900">Total Pembayaran</span>
                <span className="font-extrabold text-xl text-indigo-700">
                  {formatRupiah(totalAmount)}
                </span>
              </div>

              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={onCheckoutClick}
                  className="w-full flex items-center justify-center space-x-2 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white py-3.5 px-4 rounded-xl font-bold shadow-md hover:shadow-indigo-200 transition cursor-pointer"
                >
                  <span>Lanjut ke Pembayaran</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={clearCart}
                  className="w-full text-center text-xs text-red-600 hover:text-red-700 hover:underline py-1 transition cursor-pointer"
                >
                  Kosongkan Keranjang
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
