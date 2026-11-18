import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  CheckCircle2,
  XCircle,
  PackageCheck,
  Phone,
  MapPin,
  User,
  FileText,
  Store,
  AlertCircle,
  MessageCircle,
  Receipt,
  RotateCw,
} from 'lucide-react';
import apiClient from '../api/client.js';
import { formatRupiah } from '../utils/format.js';
import { getOrderStatusConfig } from '../utils/checkoutValidation.js';

export default function OrderStatus() {
  const { orderId } = useParams();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchOrder = () => {
    if (!orderId) return;
    setLoading(true);
    setError(null);

    apiClient
      .get(`/orders/${orderId}`)
      .then((res) => {
        setOrder(res.data);
      })
      .catch((err) => {
        console.error('Gagal memuat status pesanan:', err);
        setError(
          err.response?.status === 404
            ? 'Pesanan tidak ditemukan. Periksa kembali ID pesanan Anda.'
            : 'Terjadi kesalahan saat memuat status pesanan. Silakan coba beberapa saat lagi.'
        );
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchOrder();
  }, [orderId]);

  // Konfigurasi Badge Status
  const getStatusBadge = (status) => {
    const config = getOrderStatusConfig(status);
    let icon = <Clock className="w-4 h-4 text-gray-600" />;

    if (status === 'MENUNGGU_KONFIRMASI') {
      icon = <Clock className="w-4 h-4 text-amber-600" />;
    } else if (status === 'DIKONFIRMASI') {
      icon = <CheckCircle2 className="w-4 h-4 text-blue-600" />;
    } else if (status === 'DITOLAK') {
      icon = <XCircle className="w-4 h-4 text-red-600" />;
    } else if (status === 'SELESAI') {
      icon = <PackageCheck className="w-4 h-4 text-emerald-600" />;
    }

    return {
      ...config,
      icon,
    };
  };

  const handleWhatsAppClick = () => {
    if (order?.whatsapp_redirect_url) {
      window.open(order.whatsapp_redirect_url, '_blank', 'noopener,noreferrer');
    }
  };

  // 1. Loading State
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="bg-white border-b border-gray-200 px-6 py-4">
          <div className="max-w-4xl mx-auto flex items-center justify-between">
            <Link to="/" className="text-gray-500 hover:text-gray-800 flex items-center space-x-2 text-sm">
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali</span>
            </Link>
            <h1 className="text-base font-bold text-gray-800">Status Pesanan</h1>
            <div className="w-16" />
          </div>
        </header>

        <main className="max-w-3xl mx-auto px-4 py-10 w-full flex-1 animate-pulse space-y-6">
          <div className="bg-white rounded-2xl p-6 border border-gray-200 h-40" />
          <div className="bg-white rounded-2xl p-6 border border-gray-200 h-64" />
        </main>
      </div>
    );
  }

  // 2. Error State
  if (error || !order) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="bg-white border-b border-gray-200 px-6 py-4">
          <div className="max-w-4xl mx-auto flex items-center justify-between">
            <Link to="/" className="text-gray-500 hover:text-gray-800 flex items-center space-x-2 text-sm">
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
        </header>

        <main className="max-w-md mx-auto px-6 py-16 flex-1 flex flex-col justify-center text-center">
          <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-xs">
            <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Pesanan Tidak Ditemukan</h2>
            <p className="text-sm text-gray-500 mb-6">{error || 'ID pesanan tidak valid.'}</p>
            <div className="space-y-3">
              <button
                onClick={fetchOrder}
                className="w-full inline-flex items-center justify-center space-x-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-4 py-2.5 rounded-xl font-semibold border border-indigo-200 transition text-sm cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
                <span>Coba Lagi</span>
              </button>
              <Link
                to="/"
                className="w-full inline-flex items-center justify-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-semibold shadow-xs transition text-sm"
              >
                <span>Kembali ke Beranda</span>
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const statusConfig = getStatusBadge(order.status);
  const formattedDate = order.created_at
    ? new Date(order.created_at).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '-';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Header */}
      <header className="bg-white border-b border-gray-200 px-4 sm:px-6 py-4 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link
            to="/"
            className="text-gray-500 hover:text-gray-900 flex items-center space-x-2 text-sm font-medium transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Kembali ke Beranda</span>
            <span className="sm:hidden">Kembali</span>
          </Link>
          <div className="flex items-center space-x-2">
            <Receipt className="w-4 h-4 text-indigo-600" />
            <h1 className="text-base font-bold text-gray-900">Rincian & Status Pesanan</h1>
          </div>
          <button
            onClick={fetchOrder}
            title="Refresh Status"
            className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 w-full flex-1 space-y-6">
        {/* Kartu Status Utama */}
        <section className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-100">
            <div>
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                ID Pesanan
              </span>
              <h2 className="text-lg sm:text-xl font-mono font-black text-gray-900 mt-0.5">
                #{order.id}
              </h2>
              <p className="text-xs text-gray-500 mt-1">Dipesan pada: {formattedDate}</p>
            </div>

            {/* Badge Status */}
            <div className="flex flex-col sm:items-end">
              <span
                className={`inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full border text-xs sm:text-sm font-bold shadow-2xs ${statusConfig.badgeClass}`}
              >
                <span className={`w-2 h-2 rounded-full ${statusConfig.dotClass}`} />
                {statusConfig.icon}
                <span>{statusConfig.label}</span>
              </span>
              <p className="text-[11px] text-gray-500 mt-1.5 sm:text-right max-w-xs">
                {statusConfig.description}
              </p>
            </div>
          </div>

          {/* Banner Kontak Seller WhatsApp */}
          {order.whatsapp_redirect_url && (
            <div className="mt-6 p-4 bg-emerald-50/80 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start space-x-3">
                <div className="p-2 bg-emerald-600 text-white rounded-lg shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-emerald-950">
                    Konfirmasi Ulang atau Tanya Pesanan
                  </h4>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    Hubungi penjual langsung via WhatsApp jika Anda ingin konfirmasi status atau mengubah catatan.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleWhatsAppClick}
                className="shrink-0 inline-flex items-center justify-center space-x-2 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Hubungi Seller via WhatsApp</span>
              </button>
            </div>
          )}
        </section>

        {/* Informasi Pemesan & Alamat */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-gray-900 flex items-center space-x-2 border-b border-gray-100 pb-3">
              <User className="w-4 h-4 text-indigo-600" />
              <span>Informasi Pemesan</span>
            </h3>

            <div className="space-y-3 text-xs sm:text-sm">
              <div>
                <span className="text-gray-400 block text-xs">Nama Lengkap</span>
                <span className="font-semibold text-gray-800">{order.customer_name}</span>
              </div>

              <div>
                <span className="text-gray-400 block text-xs">Nomor WhatsApp</span>
                <span className="font-semibold text-gray-800 flex items-center space-x-1.5 mt-0.5">
                  <Phone className="w-3.5 h-3.5 text-gray-400" />
                  <span>{order.customer_phone}</span>
                </span>
              </div>

              {order.notes && (
                <div>
                  <span className="text-gray-400 block text-xs">Catatan Khusus</span>
                  <div className="flex items-start space-x-1.5 mt-0.5 text-gray-700 bg-amber-50/60 p-2.5 rounded-lg border border-amber-100 text-xs">
                    <FileText className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>{order.notes}</span>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-gray-900 flex items-center space-x-2 border-b border-gray-100 pb-3">
              <MapPin className="w-4 h-4 text-indigo-600" />
              <span>Alamat Pengiriman</span>
            </h3>

            <div className="text-xs sm:text-sm text-gray-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-gray-100">
              <p className="font-medium">{order.customer_address}</p>
            </div>

            <div className="pt-2 flex items-center space-x-2 text-xs text-gray-400">
              <Store className="w-3.5 h-3.5" />
              <span>ID Toko: <span className="font-mono text-gray-600">{order.store_id}</span></span>
            </div>
          </section>
        </div>

        {/* Rincian Menu Pesanan */}
        <section className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-xs">
          <h3 className="text-sm font-bold text-gray-900 flex items-center space-x-2 border-b border-gray-100 pb-4 mb-4">
            <Receipt className="w-4 h-4 text-indigo-600" />
            <span>Rincian Menu ({order.items?.length || 0} Item)</span>
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase">
                  <th className="py-3 px-2">Menu Produk</th>
                  <th className="py-3 px-2 text-right">Harga Satuan</th>
                  <th className="py-3 px-2 text-center">Jumlah</th>
                  <th className="py-3 px-2 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs sm:text-sm">
                {(order.items || []).map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50">
                    <td className="py-3.5 px-2 font-medium text-gray-900">
                      {item.product_name}
                    </td>
                    <td className="py-3.5 px-2 text-right text-gray-600">
                      {formatRupiah(item.price_at_purchase)}
                    </td>
                    <td className="py-3.5 px-2 text-center font-bold text-gray-700">
                      x{item.quantity}
                    </td>
                    <td className="py-3.5 px-2 text-right font-bold text-gray-900">
                      {formatRupiah(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Ringkasan Total Akhir */}
          <div className="border-t border-gray-200 mt-6 pt-4 flex flex-col items-end space-y-2">
            <div className="flex justify-between sm:w-64 text-xs sm:text-sm text-gray-500">
              <span>Subtotal Menu:</span>
              <span className="font-semibold text-gray-700">
                {formatRupiah(order.total_amount)}
              </span>
            </div>

            <div className="flex justify-between sm:w-64 text-xs sm:text-sm text-gray-500">
              <span>Biaya Pengiriman:</span>
              <span className="font-semibold text-emerald-600">Gratis / Penjual</span>
            </div>

            <div className="flex justify-between sm:w-64 text-sm sm:text-base border-t border-gray-200 pt-2 font-extrabold text-gray-900">
              <span>Total Akhir:</span>
              <span className="text-indigo-700 font-black">
                {formatRupiah(order.total_amount)}
              </span>
            </div>
          </div>
        </section>

        {/* Footer Navigation */}
        <div className="flex justify-center pt-2">
          <Link
            to="/"
            className="inline-flex items-center space-x-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
          >
            <span>Belanja Produk Lainnya di Procura</span>
            <ArrowLeft className="w-3.5 h-3.5 rotate-180" />
          </Link>
        </div>
      </main>
    </div>
  );
}
