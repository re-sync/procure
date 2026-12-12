import React, { useEffect } from 'react';
import { X, Trash2, Plus, Minus, ShoppingBag, ArrowRight } from 'lucide-react';
import { useCart } from '../../context/CartContext.jsx';
import { formatRupiah } from '../../utils/format.js';

const display = { fontFamily: "'Inter Tight', 'Inter', sans-serif" };
const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A7C9B]';

export default function CartDrawer({ isOpen, onClose, onCheckoutClick }) {
  const { items, totalCount, totalAmount, updateQuantity, removeFromCart, clearCart } = useCart();

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Stop the page behind from scrolling while open
  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true" aria-label="Keranjang Pesanan">
      <div onClick={onClose} className="animate-backdrop-in fixed inset-0 bg-[#1C1A17]/55 backdrop-blur-[2px]" aria-hidden="true" />

      <div className="fixed inset-y-0 right-0 flex max-w-full p-2 pl-6 sm:p-3 sm:pl-10">
        <div className="animate-drawer-in flex w-screen max-w-md flex-col overflow-hidden rounded-[28px] border border-line bg-page text-ink shadow-[0_24px_60px_-20px_rgba(28,26,23,0.6)]">
          {/* Header */}
          <div className="flex items-center justify-between px-6 pb-4 pt-6">
            <div>
              <h2 className="text-2xl font-medium tracking-[-0.02em]" style={display}>
                Daftar Pesanan
              </h2>
              <p className="text-xs text-muted">{totalCount} menu di dalam keranjang</p>
            </div>
            <button
              onClick={onClose}
              className={`flex h-10 w-10 items-center justify-center rounded-full border border-line transition hover:bg-card cursor-pointer ${focusRing}`}
              aria-label="Tutup keranjang"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Items */}
          <div className="flex-1 overflow-y-auto px-4 pb-4 sm:px-5">
            {items.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-card text-muted">
                  <ShoppingBag className="h-7 w-7" />
                </div>
                <h3 className="mb-1 text-lg font-medium tracking-[-0.01em]" style={display}>
                  Keranjang masih kosong
                </h3>
                <p className="mb-6 max-w-xs text-sm text-muted">
                  Pilih makanan atau minuman dari etalase untuk mulai memesan.
                </p>
                <button
                  onClick={onClose}
                  className={`h-10 rounded-full bg-ink px-5 text-sm font-semibold text-page transition hover:opacity-90 cursor-pointer ${focusRing}`}
                >
                  Lihat Menu
                </button>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {items.map((item) => {
                  const isMaxReached = item.max_stock !== undefined && item.quantity >= item.max_stock;
                  return (
                    <li key={item.id} className="flex items-start gap-3 rounded-3xl border border-line bg-card p-3">
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-page">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.name}
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              e.target.style.display = 'none';
                            }}
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-muted">
                            <ShoppingBag className="h-5 w-5" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-1">
                          <div className="min-w-0">
                            <h4 className="truncate text-sm font-semibold" title={item.name}>
                              {item.name}
                            </h4>
                            <p className="text-xs text-muted">{formatRupiah(item.price)}</p>
                          </div>
                          <button
                            onClick={() => removeFromCart(item.id)}
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-[#C85A4B] hover:text-[#FAF7F0] cursor-pointer ${focusRing}`}
                            title="Hapus menu ini"
                            aria-label={`Hapus ${item.name} dari keranjang`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          {/* Quantity stepper */}
                          <div className="flex items-center rounded-full border border-line bg-page p-0.5">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className={`flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-card cursor-pointer ${focusRing}`}
                              aria-label={`Kurangi jumlah ${item.name}`}
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-8 text-center text-sm font-semibold">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              disabled={isMaxReached}
                              title={isMaxReached ? 'Stok maksimal tercapai' : ''}
                              aria-label={`Tambah jumlah ${item.name}`}
                              className={`flex h-8 w-8 items-center justify-center rounded-full transition ${focusRing} ${
                                isMaxReached ? 'cursor-not-allowed text-muted/50' : 'hover:bg-card cursor-pointer'
                              }`}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <span className="text-base font-medium tracking-[-0.01em]" style={display}>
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

          {/* Summary + actions */}
          {items.length > 0 && (
            <div className="space-y-3 border-t border-line bg-card px-6 pb-6 pt-5">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Total pesanan</span>
                <span className="font-semibold text-ink">{totalCount} porsi/bungkus</span>
              </div>
              <div className="flex items-end justify-between">
                <span className="text-sm font-semibold">Subtotal</span>
                <span className="text-[28px] font-medium leading-none tracking-[-0.03em]" style={display}>
                  {formatRupiah(totalAmount)}
                </span>
              </div>

              <div className="space-y-1 pt-2">
                <button
                  type="button"
                  onClick={onCheckoutClick}
                  className={`flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-ink px-5 font-semibold text-page transition hover:opacity-90 cursor-pointer tap-press ${focusRing}`}
                >
                  <span>Pesan Sekarang (WhatsApp)</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={clearCart}
                  className="w-full rounded-full py-2 text-center text-xs text-muted transition hover:text-[#C85A4B] cursor-pointer"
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