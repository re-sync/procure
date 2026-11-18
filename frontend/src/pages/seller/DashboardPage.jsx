import React from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, Package, ShoppingBag, TrendingUp, Users, DollarSign } from 'lucide-react';
import SellerNavbar from '../../components/SellerNavbar.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export default function DashboardPage() {
  const { seller } = useAuth();
  const storeName = seller?.store?.name || 'Toko Anda';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SellerNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Dashboard {storeName}</h1>
            <p className="text-sm text-gray-500 mt-1">
              Selamat datang kembali. Pantau performa katalog dan status pesanan toko Anda.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <Link
              to="/seller/products"
              className="inline-flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-lg shadow-sm transition"
            >
              <Package className="w-4 h-4" />
              <span>Kelola Produk</span>
            </Link>
            <Link
              to="/seller/orders"
              className="inline-flex items-center space-x-2 bg-white hover:bg-gray-50 text-gray-800 border border-gray-300 text-sm font-medium px-4 py-2 rounded-lg shadow-sm transition"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Daftar Pesanan</span>
            </Link>
          </div>
        </div>

        {/* Metric Cards (Placeholder Task 13) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase">Total Pesanan</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">12</p>
            </div>
            <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
              <ShoppingBag className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase">Total Pendapatan</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">Rp 1.450.000</p>
            </div>
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
              <DollarSign className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase">Katalog Aktif</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">8 Produk</p>
            </div>
            <div className="p-3 bg-indigo-50 text-indigo-600 rounded-lg">
              <Package className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase">Konversi Pengunjung</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">14.8%</p>
            </div>
            <div className="p-3 bg-amber-50 text-amber-600 rounded-lg">
              <TrendingUp className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Dashboard Placeholder Content */}
        <div className="bg-white border border-gray-200 rounded-xl p-8 shadow-sm text-center">
          <div className="inline-block p-4 bg-indigo-50 rounded-full text-indigo-600 mb-4">
            <LayoutDashboard className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Visualisasi & Insight Penjual</h2>
          <p className="text-gray-500 max-w-lg mx-auto mb-6 text-sm">
            Metrik analitik real-time, grafik tren interaksi dan pendapatan, serta rekomendasi promosi
            cerdas akan diintegrasikan pada Task 13.
          </p>
          <div className="inline-flex items-center space-x-2 text-indigo-700 bg-indigo-50 px-4 py-2 rounded-lg text-sm font-semibold">
            <span>Sistem Otentikasi dan Token Seller Aktif</span>
          </div>
        </div>
      </main>
    </div>
  );
}
