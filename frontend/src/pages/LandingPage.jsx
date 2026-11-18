import React from 'react';
import { Link } from 'react-router-dom';
import { Store, ShoppingBag, ArrowRight, LayoutDashboard } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function LandingPage() {
  const { totalCount } = useCart();
  const { isAuthenticated, seller } = useAuth();

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col justify-between">
      {/* Navbar */}
      <header className="bg-white border-b border-stone-200 px-5 sm:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className="bg-amber-600 text-white p-2 rounded">
            <Store className="w-5 h-5" />
          </div>
          <span className="text-xl font-bold text-stone-900 tracking-tight">Procura</span>
        </div>
        <div className="flex items-center space-x-3">
          <Link
            to="/pizza-gaza"
            className="flex items-center space-x-1.5 text-xs sm:text-sm font-medium text-stone-700 hover:text-amber-700 transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Etalase Demo</span>
            {totalCount > 0 && (
              <span className="bg-stone-900 text-white text-xs px-1.5 py-0.2 rounded-full font-bold ml-0.5">
                {totalCount}
              </span>
            )}
          </Link>
          {isAuthenticated ? (
            <Link
              to="/seller/dashboard"
              className="inline-flex items-center space-x-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold px-3.5 py-2 rounded transition"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Dashboard Toko</span>
            </Link>
          ) : (
            <Link
              to="/seller/login"
              className="bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-medium px-3.5 py-2 rounded transition"
            >
              Masuk Penjual
            </Link>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <main className="max-w-3xl mx-auto px-5 py-12 sm:py-20 text-center my-auto">
        <span className="inline-block bg-amber-50 text-amber-900 border border-amber-200 px-3 py-1 rounded text-xs font-semibold uppercase tracking-wider mb-4">
          Etalase Kuliner & Manajemen Pesanan
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-stone-900 tracking-tight mb-4">
          Etalase Online untuk Usaha Kuliner & Frozen Food
        </h1>
        <p className="text-sm sm:text-base text-stone-600 mb-8 max-w-xl mx-auto leading-relaxed">
          Permudah pelanggan memilih menu favorit, langsung terhubung ke WhatsApp penjual dengan rincian pesanan yang rapi dan siap antar.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/pizza-gaza"
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 bg-amber-600 hover:bg-amber-700 text-white px-5 py-2.5 rounded font-semibold transition"
          >
            <span>Buka Toko Contoh (Pizza Gaza)</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          {isAuthenticated ? (
            <Link
              to="/seller/dashboard"
              className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 bg-white hover:bg-stone-100 text-stone-900 border border-stone-300 px-5 py-2.5 rounded font-semibold transition"
            >
              <LayoutDashboard className="w-4 h-4 text-stone-700" />
              <span>Kelola {seller?.store?.name || 'Toko'}</span>
            </Link>
          ) : (
            <Link
              to="/seller/login"
              className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 bg-white hover:bg-stone-100 text-stone-900 border border-stone-300 px-5 py-2.5 rounded font-semibold transition"
            >
              <span>Masuk sebagai Penjual</span>
            </Link>
          )}
        </div>
      </main>

      <footer className="text-center py-4 border-t border-stone-200 text-xs text-stone-500">
        Procura &middot; Solusi etalase digital UMKM kuliner
      </footer>
    </div>
  );
}
