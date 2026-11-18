import React from 'react';
import { Link } from 'react-router-dom';
import { Store, ShoppingCart, Search, X } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';

export default function Navbar({ store = null, onCartClick, searchQuery, onSearchChange }) {
  const { totalCount, totalAmount } = useCart();

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-30 shadow-sm backdrop-blur-md bg-white/95">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Sisi Kiri: Brand & Toko */}
          <div className="flex items-center space-x-3 min-w-0">
            <Link
              to="/"
              className="flex items-center space-x-2 text-indigo-600 hover:text-indigo-700 transition shrink-0"
              title="Beranda Procura"
            >
              <div className="bg-indigo-600 text-white p-2 rounded-lg font-bold shadow-sm">
                <Store className="w-5 h-5" />
              </div>
              <span className="font-extrabold text-xl tracking-tight text-gray-900 hidden sm:inline">
                Procura
              </span>
            </Link>

            {store && (
              <div className="flex items-center space-x-2 min-w-0 border-l border-gray-200 pl-3">
                <span className="text-gray-400 font-light">/</span>
                <Link
                  to={`/${store.slug}`}
                  className="font-bold text-gray-800 hover:text-indigo-600 transition truncate text-sm sm:text-base"
                  title={store.name}
                >
                  {store.name}
                </Link>
              </div>
            )}
          </div>

          {/* Sisi Tengah: Search Bar Ringkas (Opsional jika onSearchChange aktif) */}
          {typeof onSearchChange === 'function' && (
            <div className="flex-1 max-w-md hidden md:block">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery || ''}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Cari menu atau bahan..."
                  className="w-full pl-9 pr-8 py-1.5 text-sm bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition"
                />
                {searchQuery && (
                  <button
                    onClick={() => onSearchChange('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    title="Hapus pencarian"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Sisi Kanan: Keranjang Belanja */}
          <div className="flex items-center space-x-3 shrink-0">
            <button
              type="button"
              onClick={onCartClick}
              aria-label="Keranjang Belanja"
              className="relative flex items-center space-x-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-3.5 py-2 rounded-lg border border-indigo-100 font-medium transition cursor-pointer active:scale-95"
            >
              <div className="relative">
                <ShoppingCart className="w-5 h-5 text-indigo-600" />
                {totalCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-indigo-600 text-white text-[11px] font-bold rounded-full h-4.5 min-w-[18px] px-1 flex items-center justify-center border-2 border-white shadow-xs animate-in zoom-in-75">
                    {totalCount}
                  </span>
                )}
              </div>
              <span className="text-sm font-semibold hidden sm:inline">Keranjang</span>
              {totalAmount > 0 && (
                <span className="text-xs text-indigo-500 hidden lg:inline font-mono">
                  (Rp {totalAmount.toLocaleString('id-ID')})
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
