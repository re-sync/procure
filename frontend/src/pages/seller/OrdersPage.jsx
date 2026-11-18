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
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SellerNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Manajemen Pesanan</h1>
            <p className="text-sm text-gray-500 mt-1">
              Kelola status dan konfirmasi pesanan masuk untuk {storeName}
            </p>
          </div>

          <button
            onClick={fetchOrders}
            disabled={loading}
            className="inline-flex items-center space-x-1.5 self-start sm:self-auto bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 text-sm font-medium px-3.5 py-2 rounded-xl shadow-sm transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Perbarui Pesanan</span>
          </button>
        </div>

        {/* Feedback Messages */}
        {successMessage && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm flex items-center space-x-2">
            <Check className="w-4 h-4 flex-shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 rounded-xl text-sm flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Filter Tabs */}
        <div className="flex items-center space-x-1 overflow-x-auto pb-1 border-b border-gray-200">
          {STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const count = getTabCount(tab.id);
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-sm font-medium transition whitespace-nowrap ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                    isActive ? 'bg-indigo-700 text-white' : 'bg-gray-200 text-gray-700'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Orders List / Cards */}
        {loading && orders.length === 0 ? (
          <div className="py-20 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-3" />
            <p className="text-sm text-gray-500">Memuat pesanan masuk...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center shadow-sm">
            <div className="inline-block p-4 bg-gray-50 text-gray-400 rounded-full mb-3">
              <ShoppingBag className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-gray-900 mb-1">Tidak Ada Pesanan</h3>
            <p className="text-sm text-gray-500 max-w-sm mx-auto">
              {activeTab === 'ALL'
                ? 'Belum ada pesanan masuk ke toko Anda.'
                : `Tidak ada pesanan dengan status "${STATUS_TABS.find((t) => t.id === activeTab)?.label}".`}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const statusConfig = getOrderStatusConfig(order.status);
              const waNumber = normalizePhone(order.customer_phone);
              const waLink = waNumber ? `https://wa.me/${waNumber}` : null;
              const isActionLoading = actionLoadingId === order.id;

              return (
                <div
                  key={order.id}
                  className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-sm hover:shadow-md transition space-y-4"
                >
                  {/* Card Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-gray-100">
                    <div className="flex items-center space-x-3">
                      <span className="font-mono text-sm font-bold text-gray-900">
                        #{order.id.slice(0, 8)}
                      </span>
                      <span
                        className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${statusConfig.badgeClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dotClass}`} />
                        <span>{statusConfig.label}</span>
                      </span>
                    </div>

                    <div className="flex items-center space-x-2 text-xs text-gray-500">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{new Date(order.created_at).toLocaleString('id-ID')}</span>
                    </div>
                  </div>

                  {/* Customer Info & Order Items */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Customer Info */}
                    <div className="space-y-2 text-sm text-gray-600 md:border-r md:border-gray-100 md:pr-4">
                      <p className="font-bold text-gray-900">{order.customer_name}</p>
                      {order.customer_phone && (
                        <div className="flex items-center space-x-2">
                          <Phone className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                          {waLink ? (
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noreferrer"
                              className="text-emerald-700 hover:text-emerald-800 hover:underline inline-flex items-center space-x-1"
                            >
                              <span>{order.customer_phone}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span>{order.customer_phone}</span>
                          )}
                        </div>
                      )}
                      <div className="flex items-start space-x-2 text-xs">
                        <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{order.customer_address}</span>
                      </div>
                      {order.notes && (
                        <div className="text-xs bg-amber-50 text-amber-800 p-2 rounded-lg border border-amber-200">
                          <span className="font-semibold">Catatan:</span> {order.notes}
                        </div>
                      )}
                    </div>

                    {/* Order Items */}
                    <div className="md:col-span-2 space-y-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Item Pesanan
                      </span>
                      <div className="space-y-1.5 max-h-36 overflow-y-auto">
                        {(order.items || []).map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between text-xs py-1 px-2.5 bg-gray-50 rounded-lg"
                          >
                            <span className="font-medium text-gray-800">
                              {item.product_name} <span className="text-gray-500">x{item.quantity}</span>
                            </span>
                            <span className="font-semibold text-gray-900">
                              {formatRupiah(item.subtotal)}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Total Amount */}
                      <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                        <span className="text-xs font-semibold text-gray-600">Total Pembayaran:</span>
                        <span className="text-base font-bold text-indigo-700">
                          {formatRupiah(order.total_amount)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons depending on status */}
                  <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      {waLink && (
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center space-x-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-lg transition"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>Hubungi via WhatsApp</span>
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
                            className="inline-flex items-center space-x-1 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-lg transition disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Tolak Pesanan</span>
                          </button>
                          <button
                            type="button"
                            disabled={isActionLoading}
                            onClick={() => handleUpdateStatus(order.id, 'DIKONFIRMASI')}
                            className="inline-flex items-center space-x-1 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 rounded-lg shadow-sm transition disabled:opacity-50"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Konfirmasi Pesanan</span>
                          </button>
                        </>
                      )}

                      {order.status === 'DIKONFIRMASI' && (
                        <button
                          type="button"
                          disabled={isActionLoading}
                          onClick={() => handleUpdateStatus(order.id, 'SELESAI')}
                          className="inline-flex items-center space-x-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 rounded-lg shadow-sm transition disabled:opacity-50"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Selesaikan Pesanan</span>
                        </button>
                      )}

                      {order.status === 'SELESAI' && (
                        <span className="text-xs text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                          ✓ Transaksi Selesai
                        </span>
                      )}

                      {order.status === 'DITOLAK' && (
                        <span className="text-xs text-red-700 font-semibold bg-red-50 border border-red-200 px-2.5 py-1 rounded-lg">
                          Pesanan Ditolak (Stok Dipulihkan)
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
