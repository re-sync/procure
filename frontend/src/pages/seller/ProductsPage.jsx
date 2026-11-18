import React from 'react';
import { Package, Plus, Search } from 'lucide-react';
import SellerNavbar from '../../components/SellerNavbar.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export default function ProductsPage() {
  const { seller } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SellerNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Manajemen Produk</h1>
            <p className="text-sm text-gray-500 mt-1">
              Daftar katalog produk toko {seller?.store?.name || ''}
            </p>
          </div>

          <button
            type="button"
            className="inline-flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-lg shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Produk</span>
          </button>
        </div>

        {/* Search bar & filter */}
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm mb-6 flex items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Cari produk berdasarkan nama..."
              className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <span className="text-sm text-gray-500 hidden sm:inline">Katalog Aktif</span>
        </div>

        {/* Empty state / placeholder */}
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center shadow-sm">
          <div className="inline-block p-4 bg-indigo-50 text-indigo-600 rounded-full mb-3">
            <Package className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-gray-900 mb-1">Manajemen Produk Penjual</h3>
          <p className="text-sm text-gray-500 max-w-md mx-auto mb-6">
            Fitur CRUD produk (nama, deskripsi, harga, foto, stok, dan tag kategori) akan
            diintegrasikan penuh dengan API backend `/api/v1/products`.
          </p>
          <span className="text-xs bg-indigo-50 text-indigo-700 font-semibold px-3 py-1.5 rounded-full">
            API Client Terhubung ke /api/v1
          </span>
        </div>
      </main>
    </div>
  );
}
