import React from 'react';
import { ShoppingBag, RefreshCw, Loader2 } from 'lucide-react';
import SellerNavbar from '../../components/organisms/SellerNavbar.jsx';
import OrderCard from '../../components/organisms/OrderCard.jsx';
import AlertBanner from '../../components/atoms/AlertBanner.jsx';
import Button from '../../components/atoms/Button.jsx';
import ConfirmModal from '../../components/molecules/ConfirmModal.jsx';
import PageHeader from '../../components/molecules/PageHeader.jsx';
import EmptyState from '../../components/molecules/EmptyState.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSellerOrders } from '../../hooks/useSellerOrders.js';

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

  const {
    orders,
    filteredOrders,
    activeTab,
    setActiveTab,
    loading,
    actionLoadingId,
    errorMessage,
    successMessage,
    fetchOrders,
    handleUpdateStatus,
    getTabCount,
    rejectOrderId,
    cancelRejectOrder,
    confirmRejectOrder,
  } = useSellerOrders();

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <SellerNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 w-full space-y-5">
        <PageHeader
          title="Pesanan Masuk"
          subtitle={`Daftar pesanan pembeli yang masuk untuk ${storeName}`}
          actions={
            <Button variant="secondary" onClick={fetchOrders} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Perbarui Daftar</span>
            </Button>
          }
        />

        <AlertBanner variant="success">{successMessage}</AlertBanner>
        <AlertBanner variant="error">{errorMessage}</AlertBanner>

        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 border-b border-stone-200">
          {STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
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
                  {getTabCount(tab.id)}
                </span>
              </button>
            );
          })}
        </div>

        {loading && orders.length === 0 ? (
          <div className="py-16 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-stone-500 mx-auto mb-2" />
            <p className="text-xs text-stone-500">Memuat pesanan...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="w-6 h-6" />}
            title="Belum ada pesanan"
            description={
              activeTab === 'ALL'
                ? 'Belum ada pesanan yang masuk ke toko ini.'
                : `Tidak ada pesanan dengan status "${STATUS_TABS.find((t) => t.id === activeTab)?.label}".`
            }
          />
        ) : (
          <div className="space-y-3.5">
            {filteredOrders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                isActionLoading={actionLoadingId === order.id}
                onUpdateStatus={handleUpdateStatus}
              />
            ))}
          </div>
        )}
      </main>

      <ConfirmModal
        isOpen={Boolean(rejectOrderId)}
        onClose={cancelRejectOrder}
        onConfirm={confirmRejectOrder}
        title="Tolak Pesanan?"
        message="Apakah Anda yakin ingin menolak pesanan ini? Stok produk akan dikembalikan secara otomatis."
        confirmLabel="Tolak Pesanan"
        confirmVariant="danger"
        loading={Boolean(rejectOrderId && actionLoadingId === rejectOrderId)}
      />
    </div>
  );
}
