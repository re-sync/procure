import React, { useState, useEffect } from 'react';
import {
  ShoppingBag,
  Filter,
  CheckCircle,
  XCircle,
  Clock,
  Phone,
  MapPin,
  ExternalLink,
  RefreshCw,
  Loader2,
  AlertCircle,
  Check,
} from 'lucide-react';
import SellerNavbar from '../../components/SellerNavbar.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import apiClient from '../../api/client.js';
import { formatRupiah } from '../../utils/format.js';
import { getOrderStatusConfig, normalizePhone } from '../../utils/checkoutValidation.js';

const STATUS_TABS = [
  { id: 'ALL', label: 'Semua' },
  { id: 'MENUNGGU_KONFIRMASI', label: 'Menunggu Konfirmasi' },
  { id: 'DIKONFIRMASI', label: 'Dikonfirmasi' },
  { id: 'SELESAI', label: 'Selesai' },
  { id: 'DITOLAK', label: 'Ditolak' },
];

export default function OrdersPage() {
  const { seller } = useAuth();
  const storeName = seller?.store?.name || 'Toko Anda';

  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  const fetchOrders = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.get('/orders');
      setOrders(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Gagal mengambil daftar pesanan:', err);
      setErrorMessage('Gagal memuat daftar pesanan. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleUpdateStatus = async (orderId, newStatus) => {
    if (newStatus === 'DITOLAK') {
      const confirmReject = window.confirm(
        'Apakah Anda yakin ingin menolak pesanan ini? Stok produk akan dikembalikan secara otomatis.'
      );
      if (!confirmReject) return;
    }

    setActionLoadingId(orderId);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await apiClient.patch(`/orders/${orderId}/status`, {
        status: newStatus,
      });

      // Update order in state
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, ...res.data } : o))
      );

      const statusConfig = getOrderStatusConfig(newStatus);
      setSuccessMessage(`Pesanan #${orderId.slice(0, 8)} berhasil diubah menjadi: ${statusConfig.label}`);
      setTimeout(() => setSuccessMessage(null), 3500);
    } catch (err) {
      const detail = err.response?.data?.detail || 'Gagal mengubah status pesanan.';
      setErrorMessage(detail);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Filter orders by active status tab
  const filteredOrders = orders.filter((order) => {
    if (activeTab === 'ALL') return true;
    return order.status === activeTab;
  });

  // Calculate counts for badges
  const getTabCount = (tabId) => {
    if (tabId === 'ALL') return orders.length;
    return orders.filter((o) => o.status === tabId).length;
  };

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <SellerNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 w-full space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-stone-900">Pesanan Masuk</h1>
            <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
              Daftar pesanan pembeli yang masuk untuk {storeName}
            </p>
          </div>

          <button
            onClick={fetchOrders}
            disabled={loading}
            className="inline-flex items-center space-x-1.5 self-start sm:self-auto bg-white hover:bg-stone-100 border border-stone-300 text-stone-700 text-xs sm:text-sm font-medium px-3 py-2 rounded transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Perbarui Daftar</span>
          </button>
        </div>

        {/* Notifikasi */}
        {successMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded text-xs sm:text-sm flex items-center space-x-2">
            <Check className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-900 rounded text-xs sm:text-sm flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Tab Status */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 border-b border-stone-200">
          {STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const count = getTabCount(tab.id);
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded text-xs sm:text-sm font-medium transition whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-amber-600 text-white'
                    : 'text-stone-700 hover:bg-stone-200/60'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] px-1.5 py-0.2 rounded-full font-bold ${
                    isActive ? 'bg-amber-800 text-white' : 'bg-stone-200 text-stone-800'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Daftar Pesanan */}
        {loading && orders.length === 0 ? (
          <div className="py-16 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-stone-500 mx-auto mb-2" />
            <p className="text-xs text-stone-500">Memuat pesanan...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-lg p-10 text-center">
            <div className="inline-block p-3 bg-stone-100 text-stone-400 rounded-full mb-2">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <h2 className="text-sm sm:text-base font-bold text-stone-900 mb-1">Belum ada pesanan</h2>
            <p className="text-xs text-stone-500 max-w-sm mx-auto">
              {activeTab === 'ALL'
                ? 'Belum ada pesanan yang masuk ke toko ini.'
                : `Tidak ada pesanan dengan status "${STATUS_TABS.find((t) => t.id === activeTab)?.label}".`}
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredOrders.map((order) => {
              const statusConfig = getOrderStatusConfig(order.status);
              const waNumber = normalizePhone(order.customer_phone);
              const waLink = waNumber ? `https://wa.me/${waNumber}` : null;
              const isActionLoading = actionLoadingId === order.id;

              return (
                <div
                  key={order.id}
                  className="bg-white border border-stone-200 rounded-lg p-4 sm:p-5 space-y-3.5"
                >
                  {/* Baris Atas */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2.5 border-b border-stone-100">
                    <div className="flex items-center space-x-2.5">
                      <span className="font-mono text-xs sm:text-sm font-bold text-stone-900">
                        #{order.id.slice(0, 8)}
                      </span>
                      <span
                        className={`inline-flex items-center space-x-1.5 px-2 py-0.5 rounded text-[11px] font-medium border ${statusConfig.badgeClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dotClass}`} />
                        <span>{statusConfig.label}</span>
                      </span>
                    </div>

                    <div className="flex items-center space-x-1.5 text-xs text-stone-500">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{new Date(order.created_at).toLocaleString('id-ID')}</span>
                    </div>
                  </div>

                  {/* Info Pemesan & Daftar Menu */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm">
                    {/* Pemesan */}
                    <div className="space-y-1.5 text-stone-700 md:border-r md:border-stone-100 md:pr-4">
                      <p className="font-bold text-stone-900">{order.customer_name}</p>
                      {order.customer_phone && (
                        <div className="flex items-center space-x-1.5">
                          <Phone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          {waLink ? (
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noreferrer"
                              className="text-emerald-800 hover:text-emerald-950 font-medium hover:underline inline-flex items-center space-x-1"
                            >
                              <span>{order.customer_phone}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span>{order.customer_phone}</span>
                          )}
                        </div>
                      )}
                      <div className="flex items-start space-x-1.5 text-xs">
                        <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                        <span className="text-stone-600 leading-relaxed">{order.customer_address}</span>
                      </div>
                      {order.notes && (
                        <div className="text-xs bg-stone-100 text-stone-800 p-2 rounded border border-stone-200 mt-1">
                          <span className="font-semibold">Catatan:</span> {order.notes}
                        </div>
                      )}
                    </div>

                    {/* Menu Pesanan */}
                    <div className="md:col-span-2 space-y-2">
                      <span className="text-xs font-semibold text-stone-600">
                        Menu yang dipesan:
                      </span>
                      <div className="space-y-1 max-h-36 overflow-y-auto">
                        {(order.items || []).map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between text-xs py-1 px-2.5 bg-stone-50 rounded border border-stone-100"
                          >
                            <span className="text-stone-800">
                              {item.product_name} <span className="text-stone-500">x{item.quantity}</span>
                            </span>
                            <span className="font-semibold text-stone-900">
                              {formatRupiah(item.subtotal)}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Total */}
                      <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                        <span className="text-xs font-semibold text-stone-600">Total Pembayaran:</span>
                        <span className="text-sm sm:text-base font-bold text-stone-900">
                          {formatRupiah(order.total_amount)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tombol Aksi */}
                  <div className="pt-2.5 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      {waLink && (
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center space-x-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded transition"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>Kirim Pesan WhatsApp</span>
                        </a>
                      )}
                    </div>

                    <div className="flex items-center space-x-2">
                      {order.status === 'MENUNGGU_KONFIRMASI' && (
                        <>
                          <button
                            type="button"
                            disabled={isActionLoading}
                            onClick={() => handleUpdateStatus(order.id, 'DITOLAK')}
                            className="inline-flex items-center space-x-1 text-xs font-medium text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded transition disabled:opacity-50 cursor-pointer tap-press-sm"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Tolak</span>
                          </button>
                          <button
                            type="button"
                            disabled={isActionLoading}
                            onClick={() => handleUpdateStatus(order.id, 'DIKONFIRMASI')}
                            className="inline-flex items-center space-x-1 text-xs font-medium text-white bg-amber-600 hover:bg-amber-700 px-3 py-1.5 rounded transition disabled:opacity-50 cursor-pointer tap-press-sm"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Konfirmasi</span>
                          </button>
                        </>
                      )}

                      {order.status === 'DIKONFIRMASI' && (
                        <button
                          type="button"
                          disabled={isActionLoading}
                          onClick={() => handleUpdateStatus(order.id, 'SELESAI')}
                          className="inline-flex items-center space-x-1 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 px-3.5 py-1.5 rounded transition disabled:opacity-50 cursor-pointer tap-press-sm"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Tandai Selesai</span>
                        </button>
                      )}

                      {order.status === 'SELESAI' && (
                        <span className="text-xs text-emerald-800 font-medium bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded">
                          Transaksi Selesai
                        </span>
                      )}

                      {order.status === 'DITOLAK' && (
                        <span className="text-xs text-red-800 font-medium bg-red-50 border border-red-200 px-2.5 py-1 rounded">
                          Ditolak (Stok Dipulihkan)
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
