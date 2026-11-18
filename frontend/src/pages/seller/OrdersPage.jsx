import React from 'react';
import { ShoppingBag, Filter, Clock } from 'lucide-react';
import SellerNavbar from '../../components/SellerNavbar.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export default function OrdersPage() {
  const { seller } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SellerNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Manajemen Pesanan</h1>
            <p className="text-sm text-gray-500 mt-1">
              Daftar pesanan masuk untuk toko {seller?.store?.name || ''}
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              className="inline-flex items-center space-x-2 bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 text-sm font-medium px-3 py-2 rounded-lg shadow-sm transition"
            >
              <Filter className="w-4 h-4" />
              <span>Semua Status</span>
            </button>
          </div>
        </div>

        {/* Empty state / placeholder */}
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center shadow-sm">
          <div className="inline-block p-4 bg-emerald-50 text-emerald-600 rounded-full mb-3">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-gray-900 mb-1">Daftar Pesanan Pelanggan</h3>
          <p className="text-sm text-gray-500 max-w-md mx-auto mb-6">
            Daftar pesanan dengan status PENDING, DIPROSES, SELESAI, dan BATAL, serta perubahan
            status pesanan real-time akan diimplementasikan pada Task 12 & 13.
          </p>
          <div className="inline-flex items-center space-x-2 text-xs bg-amber-50 text-amber-800 font-semibold px-3 py-1.5 rounded-full border border-amber-200">
            <Clock className="w-3.5 h-3.5" />
            <span>Menunggu Integrasi Pesanan</span>
          </div>
        </div>
      </main>
    </div>
  );
}
