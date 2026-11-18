import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { PackageCheck, ArrowLeft, Clock } from 'lucide-react';

export default function OrderStatusPage() {
  const { orderId } = useParams();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center space-x-3">
          <Link to="/" className="text-gray-500 hover:text-gray-800 transition">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-xl font-bold text-gray-900">Status Pesanan</h1>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-12 flex-1 w-full text-center">
        <div className="bg-white border border-gray-200 rounded-xl p-8 shadow-sm">
          <div className="inline-block p-4 bg-emerald-50 rounded-full text-emerald-600 mb-4">
            <PackageCheck className="w-10 h-10" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Tracking Pesanan</h2>
          <p className="text-gray-500 font-mono text-sm mb-6">ID: {orderId}</p>

          <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-lg flex items-center justify-center space-x-2 text-sm max-w-md mx-auto mb-6">
            <Clock className="w-4 h-4 shrink-0" />
            <span>Fitur pelacakan status pesanan real-time akan diimplementasikan pada Task 12.</span>
          </div>

          <Link
            to="/"
            className="inline-flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-lg font-medium shadow-sm transition"
          >
            <span>Kembali ke Beranda</span>
          </Link>
        </div>
      </main>
    </div>
  );
}
