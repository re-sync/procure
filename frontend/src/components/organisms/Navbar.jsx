import React from 'react';
import { Link } from 'react-router-dom';
import { Store, ShoppingCart, LayoutDashboard } from 'lucide-react';
import { useCart } from '../../context/CartContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import SearchInput from '../molecules/SearchInput.jsx';

export default function Navbar({ store = null, onCartClick, searchQuery, onSearchChange }) {
  const { totalCount, totalAmount } = useCart();
  const { isAuthenticated } = useAuth();

  return (
    <header className="bg-white border-b border-stone-200 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          <div className="flex items-center space-x-2.5 min-w-0">
            <Link
              to="/"
              className="flex items-center space-x-2 text-stone-900 hover:text-amber-700 transition-colors shrink-0"
              title="Beranda Procura"
            >
              <div className="bg-amber-600 text-white p-2 rounded">
                <Store className="w-5 h-5" />
              </div>
              <span className="font-bold text-lg sm:text-xl tracking-tight text-stone-900 hidden sm:inline">
                Procura
              </span>
            </Link>

            {store && (
              <div className="flex items-center space-x-2 min-w-0 border-l border-stone-300 pl-2.5">
                <span className="text-stone-400 font-light">/</span>
                <Link
                  to={`/${store.slug}`}
                  className="font-semibold text-stone-800 hover:text-amber-700 transition-colors truncate text-sm sm:text-base"
                  title={store.name}
                >
                  {store.name}
                </Link>
              </div>
            )}
          </div>

          {typeof onSearchChange === 'function' && (
            <div className="flex-1 max-w-sm hidden md:block">
              <SearchInput
                value={searchQuery}
                onChange={onSearchChange}
                placeholder="Cari menu..."
                ariaLabel="Cari menu makanan atau minuman"
                clearAriaLabel="Hapus kata kunci pencarian"
              />
            </div>
          )}

          <div className="flex items-center space-x-2.5 shrink-0">
            {isAuthenticated && (
              <Link
                to="/seller/dashboard"
                className="inline-flex items-center space-x-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 px-3 py-2 rounded text-xs font-semibold transition"
                title="Kembali ke Dashboard Toko"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-stone-700" />
                <span className="hidden sm:inline">Dashboard Toko</span>
              </Link>
            )}

            <button
              type="button"
              onClick={onCartClick}
              aria-label={`Keranjang belanja, ${totalCount} item`}
              className="min-h-[40px] relative flex items-center space-x-2 bg-amber-600 hover:bg-amber-700 text-white px-3 sm:px-4 py-2 rounded font-medium transition cursor-pointer tap-press"
            >
              <div className="relative">
                <ShoppingCart className="w-4 h-4 text-white" />
                {totalCount > 0 && (
                  <span
                    key={totalCount}
                    className="absolute -top-2.5 -right-2.5 bg-stone-900 text-white text-[11px] font-bold rounded-full h-4.5 min-w-[18px] px-1 flex items-center justify-center border-2 border-white animate-badge-pop"
                  >
                    {totalCount}
                  </span>
                )}
              </div>
              <span className="text-sm font-semibold hidden sm:inline">Pesanan</span>
              {totalAmount > 0 && (
                <span className="text-xs text-amber-100 hidden lg:inline font-mono">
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
