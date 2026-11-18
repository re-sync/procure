import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Store,
  LayoutDashboard,
  Package,
  ShoppingBag,
  BarChart3,
  LogOut,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function SellerNavbar() {
  const { seller, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/seller/login');
  };

  const navItems = [
    { label: 'Ringkasan', path: '/seller/dashboard', icon: LayoutDashboard },
    { label: 'Daftar Menu', path: '/seller/products', icon: Package },
    { label: 'Pesanan Masuk', path: '/seller/orders', icon: ShoppingBag },
    { label: 'Analisis Penjualan', path: '/seller/analytics', icon: BarChart3 },
  ];

  const storeSlug = seller?.store?.slug || 'pizza-gaza';

  return (
    <header className="bg-white border-b border-stone-200 sticky top-0 z-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-6 sm:space-x-8">
            <Link to="/seller/dashboard" className="flex items-center space-x-2">
              <div className="bg-amber-600 text-white p-1.5 rounded">
                <Store className="w-5 h-5" />
              </div>
              <span className="font-bold text-stone-900 text-base sm:text-lg">Procura Toko</span>
            </Link>

            <nav className="hidden sm:flex space-x-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`flex items-center space-x-2 px-3 py-2 rounded text-xs sm:text-sm font-medium transition ${
                      isActive
                        ? 'bg-stone-100 text-stone-900 font-semibold'
                        : 'text-stone-600 hover:text-stone-900 hover:bg-stone-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-stone-500" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center space-x-3">
            <Link
              to={`/${storeSlug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center space-x-1 text-xs font-medium text-stone-700 hover:text-stone-900 bg-stone-50 border border-stone-200 px-2.5 py-1.5 rounded transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Etalase Toko</span>
            </Link>

            <div className="text-right hidden sm:block border-l border-stone-200 pl-3">
              <p className="text-xs sm:text-sm font-semibold text-stone-900">
                {seller?.store?.name || seller?.user?.full_name || 'Penjual'}
              </p>
              <p className="text-[11px] text-stone-500 font-mono">/{storeSlug}</p>
            </div>

            <button
              onClick={handleLogout}
              title="Keluar dari akun toko"
              aria-label="Keluar dari akun toko"
              className="p-2 text-stone-400 hover:text-red-700 hover:bg-stone-100 rounded transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
