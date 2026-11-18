import React from 'react';
import { Link } from 'react-router-dom';
import { Store, ShoppingBag, ShieldCheck, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';

export default function LandingPage() {
  const { totalCount } = useCart();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      {/* Navbar */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center space-x-2">
          <div className="bg-indigo-600 text-white p-2 rounded-lg font-bold">
            <Store className="w-5 h-5" />
          </div>
          <span className="text-xl font-bold text-gray-900 tracking-tight">Procura</span>
        </div>
        <div className="flex items-center space-x-4">
          <Link
            to="/pizza-gaza"
            className="flex items-center space-x-1 text-sm font-medium text-gray-700 hover:text-indigo-600 transition"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Etalase Demo</span>
            {totalCount > 0 && (
              <span className="bg-indigo-600 text-white text-xs px-2 py-0.5 rounded-full font-bold ml-1">
                {totalCount}
              </span>
            )}
          </Link>
          <Link
            to="/seller/login"
            className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition"
          >
            Portal Seller
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <main className="max-w-4xl mx-auto px-6 py-16 text-center my-auto">
        <div className="inline-flex items-center space-x-2 bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider mb-6">
          <ShieldCheck className="w-4 h-4" />
          <span>Multi-Seller Catalog & Order Management</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-extrabold text-gray-900 tracking-tight mb-6">
          Platform Belanja & Manajemen Toko Terintegrasi
        </h1>
        <p className="text-lg text-gray-600 mb-10 max-w-2xl mx-auto leading-relaxed">
          Kunjungi etalase toko pedagang favorit atau kelola katalog dan pesanan toko Anda secara
          real-time dengan rekomendasi cerdas.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            to="/pizza-gaza"
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg font-semibold shadow transition"
          >
            <span>Kunjungi Toko Demo (Pizza Gaza)</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/seller/login"
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 px-6 py-3 rounded-lg font-semibold transition"
          >
            <span>Masuk sebagai Penjual</span>
          </Link>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 py-6 text-center text-sm text-gray-500">
        &copy; {new Date().getFullYear()} Procura Platform. All rights reserved.
      </footer>
    </div>
  );
}
