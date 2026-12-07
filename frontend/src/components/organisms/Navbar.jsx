import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, LayoutDashboard } from 'lucide-react';
import { useCart } from '../../context/CartContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import ThemeToggle from '../atoms/ThemeToggle.jsx';
import { SearchField, focusRing } from '../molecules/SellerUI.jsx';
import { formatRupiah } from '../../utils/format.js';

// Same logos as the landing page: dark logo in light mode, white logo in dark mode.
const LOGO_SRC = '/shoplogo.png';
const LOGO_DARK_SRC = '/shoplogowhite.png';

export default function Navbar({ store = null, onCartClick, searchQuery, onSearchChange }) {
  const { totalCount, totalAmount } = useCart();
  const { isAuthenticated } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-page/85 text-ink backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-20 items-center justify-between gap-3">
          {/* Logo (to the landing page) / store name breadcrumb */}
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" title="Beranda" className={`shrink-0 rounded-lg ${focusRing}`}>
              <img src={LOGO_SRC} alt="Beranda" className="h-10 w-auto dark:hidden" />
              <img src={LOGO_DARK_SRC} alt="Beranda" className="hidden h-10 w-auto dark:block" />
            </Link>

            {store && (
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="text-lg font-light text-line">/</span>
                <Link
                  to={`/${store.slug}`}
                  title={store.name}
                  className={`truncate rounded text-sm font-semibold transition hover:text-muted sm:text-base ${focusRing}`}
                >
                  {store.name}
                </Link>
              </div>
            )}
          </div>

          {typeof onSearchChange === 'function' && (
            <SearchField
              value={searchQuery}
              onChange={onSearchChange}
              placeholder="Cari menu..."
              ariaLabel="Cari menu makanan atau minuman"
              className="hidden max-w-sm flex-1 md:block"
            />
          )}

          <div className="flex shrink-0 items-center gap-2">
            {isAuthenticated && (
              <Link
                to="/seller/dashboard"
                title="Kembali ke Dashboard Toko"
                className={`inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-card px-3.5 text-xs font-semibold transition hover:bg-line ${focusRing}`}
              >
                <LayoutDashboard className="h-4 w-4" />
                <span className="hidden sm:inline">Dashboard Toko</span>
              </Link>
            )}

            <ThemeToggle />

            {/* Cart: dark pill with a count badge and the running total */}
            <button
              type="button"
              onClick={onCartClick}
              aria-label={`Keranjang belanja, ${totalCount} item`}
              className={`relative inline-flex h-11 items-center gap-2 rounded-full bg-ink pl-4 pr-4 text-sm font-semibold text-page transition hover:opacity-90 cursor-pointer tap-press ${focusRing}`}
            >
              <span className="relative">
                <ShoppingCart className="h-4 w-4" />
                {totalCount > 0 && (
                  <span
                    key={totalCount}
                    className="animate-badge-pop absolute -right-2.5 -top-2.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-ink bg-[#D4A338] px-1 text-[10px] font-bold text-[#1C1A17]"
                  >
                    {totalCount}
                  </span>
                )}
              </span>
              <span className="hidden sm:inline">Pesanan</span>
              {totalAmount > 0 && (
                <span className="hidden rounded-full bg-page/15 px-2.5 py-0.5 text-xs lg:inline">{formatRupiah(totalAmount)}</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}