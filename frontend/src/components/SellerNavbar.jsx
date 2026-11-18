import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Store,
  LayoutDashboard,
  Package,
  ShoppingBag,
  Sparkles,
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
    { label: 'Dashboard', path: '/seller/dashboard', icon: LayoutDashboard },
    { label: 'Produk', path: '/seller/products', icon: Package },
    { label: 'Pesanan', path: '/seller/orders', icon: ShoppingBag },
    { label: 'Analitik DS', path: '/seller/analytics', icon: Sparkles },
  ];

  const storeSlug = seller?.store?.slug || 'pizza-gaza';

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-20 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-8">
            <Link to="/seller/dashboard" className="flex items-center space-x-2">
              <div className="bg-indigo-600 text-white p-1.5 rounded-lg">
                <Store className="w-5 h-5" />
              </div>
              <span className="font-bold text-gray-900 text-lg">Procura Seller</span>
            </Link>

            <nav className="hidden sm:flex space-x-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium transition ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center space-x-4">
            <Link
              to={`/${storeSlug}`}
              target="_blank"
              rel="noreferrer"
              className="hidden md:flex items-center space-x-1 text-xs font-medium text-gray-600 hover:text-indigo-600 bg-gray-50 border border-gray-200 px-2.5 py-1.5 rounded-lg transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Lihat Etalase Toko</span>
            </Link>

            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-gray-900">
                {seller?.store?.name || seller?.user?.full_name || 'Pedagang'}
              </p>
              <p className="text-xs text-gray-500 font-mono">/{storeSlug}</p>
            </div>

            <button
              onClick={handleLogout}
              title="Keluar"
              className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
