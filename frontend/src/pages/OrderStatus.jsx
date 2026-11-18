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
    <div className="min-h-screen bg-stone-50 flex flex-col">
      {/* Top Header */}
      <header className="bg-white border-b border-stone-200 px-4 sm:px-6 py-3.5 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link
            to="/"
            className="text-stone-600 hover:text-stone-900 flex items-center space-x-1.5 text-xs sm:text-sm font-medium transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Kembali ke Beranda</span>
            <span className="sm:hidden">Kembali</span>
          </Link>
          <div className="flex items-center space-x-2">
            <Receipt className="w-4 h-4 text-stone-700" />
            <h1 className="text-sm sm:text-base font-bold text-stone-900">Rincian & Status Pesanan</h1>
          </div>
          <button
            onClick={fetchOrder}
            title="Perbarui Status"
            className="p-1.5 text-stone-500 hover:text-stone-800 hover:bg-stone-100 rounded transition cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 w-full flex-1 space-y-5">
        {/* Kartu Status Utama */}
        <section className="bg-white border border-stone-200 rounded-lg p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100">
            <div>
              <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                Nomor Pesanan
              </span>
              <h2 className="text-base sm:text-lg font-mono font-bold text-stone-900 mt-0.5">
                #{order.id}
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">Waktu pemesanan: {formattedDate}</p>
            </div>

            {/* Badge Status */}
            <div className="flex flex-col sm:items-end">
              <span
                className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded border text-xs sm:text-sm font-semibold ${statusConfig.badgeClass}`}
              >
                <span className={`w-2 h-2 rounded-full ${statusConfig.dotClass}`} />
                {statusConfig.icon}
                <span>{statusConfig.label}</span>
              </span>
              <p className="text-xs text-stone-500 mt-1 sm:text-right max-w-xs">
                {statusConfig.description}
              </p>
            </div>
          </div>

          {/* Banner Kontak Seller WhatsApp */}
          {order.whatsapp_redirect_url && (
            <div className="mt-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start space-x-2.5">
                <div className="p-2 bg-emerald-700 text-white rounded shrink-0">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-emerald-950">
                    Hubungi Penjual via WhatsApp
                  </h3>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    Kirim pesan atau tanyakan langsung status pengantaran menu Anda kepada penjual.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleWhatsAppClick}
                className="shrink-0 inline-flex items-center justify-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded text-xs sm:text-sm font-semibold transition cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Buka WhatsApp</span>
              </button>
            </div>
          )}
        </section>

        {/* Informasi Pemesan & Alamat */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          <section className="bg-white border border-stone-200 rounded-lg p-4 sm:p-5 space-y-3">
            <h3 className="text-xs sm:text-sm font-bold text-stone-900 flex items-center space-x-2 border-b border-stone-100 pb-2.5">
              <User className="w-4 h-4 text-stone-600" />
              <span>Data Pembeli</span>
            </h3>

            <div className="space-y-2 text-xs sm:text-sm">
              <div>
                <span className="text-stone-500 block text-[11px]">Nama Pembeli</span>
                <span className="font-semibold text-stone-800">{order.customer_name}</span>
              </div>

              <div>
                <span className="text-stone-500 block text-[11px]">Nomor WhatsApp</span>
                <span className="font-semibold text-stone-800 flex items-center space-x-1.5 mt-0.5">
                  <Phone className="w-3.5 h-3.5 text-stone-400" />
                  <span>{order.customer_phone}</span>
                </span>
              </div>

              {order.notes && (
                <div>
                  <span className="text-stone-500 block text-[11px]">Catatan Pesanan</span>
                  <div className="flex items-start space-x-1.5 mt-0.5 text-stone-800 bg-stone-100 p-2.5 rounded border border-stone-200 text-xs">
                    <FileText className="w-3.5 h-3.5 text-stone-500 shrink-0 mt-0.5" />
                    <span>{order.notes}</span>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="bg-white border border-stone-200 rounded-lg p-4 sm:p-5 space-y-3">
            <h3 className="text-xs sm:text-sm font-bold text-stone-900 flex items-center space-x-2 border-b border-stone-100 pb-2.5">
              <MapPin className="w-4 h-4 text-stone-600" />
              <span>Alamat Pengantaran</span>
            </h3>

            <div className="text-xs sm:text-sm text-stone-800 leading-relaxed bg-stone-50 p-3 rounded border border-stone-200">
              <p>{order.customer_address}</p>
            </div>
          </section>
        </div>

        {/* Rincian Menu Pesanan */}
        <section className="bg-white border border-stone-200 rounded-lg p-4 sm:p-5">
          <h3 className="text-xs sm:text-sm font-bold text-stone-900 flex items-center space-x-2 border-b border-stone-100 pb-3 mb-3">
            <Receipt className="w-4 h-4 text-stone-600" />
            <span>Rincian Menu ({order.items?.length || 0} Macam)</span>
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs font-semibold text-stone-600">
                  <th className="py-2.5 px-2">Nama Menu</th>
                  <th className="py-2.5 px-2 text-right">Harga</th>
                  <th className="py-2.5 px-2 text-center">Jumlah</th>
                  <th className="py-2.5 px-2 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {(order.items || []).map((item) => (
                  <tr key={item.id} className="hover:bg-stone-50">
                    <td className="py-2.5 px-2 font-medium text-stone-900">
                      {item.product_name}
                    </td>
                    <td className="py-2.5 px-2 text-right text-stone-600">
                      {formatRupiah(item.price_at_purchase)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-semibold text-stone-800">
                      x{item.quantity}
                    </td>
                    <td className="py-2.5 px-2 text-right font-bold text-stone-900">
                      {formatRupiah(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Ringkasan Total */}
          <div className="border-t border-stone-200 mt-4 pt-3 flex flex-col items-end space-y-1.5 text-xs sm:text-sm">
            <div className="flex justify-between sm:w-60 text-stone-600">
              <span>Subtotal:</span>
              <span className="font-semibold text-stone-800">
                {formatRupiah(order.total_amount)}
              </span>
            </div>

            <div className="flex justify-between sm:w-60 text-stone-600">
              <span>Pengantaran:</span>
              <span className="font-medium text-emerald-800">Konfirmasi via WA</span>
            </div>

            <div className="flex justify-between sm:w-60 text-sm sm:text-base border-t border-stone-200 pt-2 font-bold text-stone-900">
              <span>Total Tagihan:</span>
              <span>
                {formatRupiah(order.total_amount)}
              </span>
            </div>
          </div>
        </section>

        {/* Footer Navigation */}
        <div className="flex justify-center pt-2">
          <Link
            to="/"
            className="inline-flex items-center space-x-1.5 text-xs font-semibold text-amber-800 hover:text-amber-950 hover:underline"
          >
            <span>Kembali ke Beranda Toko</span>
            <ArrowLeft className="w-3.5 h-3.5 rotate-180" />
          </Link>
        </div>
      </main>
    </div>
  );
}
