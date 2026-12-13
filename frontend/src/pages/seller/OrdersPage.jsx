import React, { useLayoutEffect, useRef, useState } from 'react';
import { ShoppingBag, RefreshCw } from 'lucide-react';
import SellerNavbar from '../../components/organisms/SellerNavbar.jsx';
import OrderCard from '../../components/organisms/OrderCard.jsx';
import AlertBanner from '../../components/atoms/AlertBanner.jsx';
import ConfirmModal from '../../components/molecules/ConfirmModal.jsx';
import {
  SellerPage,
  PageTitle,
  PillButton,
  LoadingBlock,
  EmptyBlock,
  focusRing,
} from '../../components/molecules/SellerUI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSellerOrders } from '../../hooks/useSellerOrders.js';

const STATUS_TABS = [
  { id: 'ALL', label: 'Semua' },
  { id: 'MENUNGGU_KONFIRMASI', label: 'Menunggu Konfirmasi' },
  { id: 'DIKONFIRMASI', label: 'Dikonfirmasi' },
  { id: 'SELESAI', label: 'Selesai' },
  { id: 'DITOLAK', label: 'Ditolak' },
];

// Status tabs as a segmented pill control; the dark pill slides to the chosen tab (same feel as the navbar).
function StatusTabs({ activeTab, onChange, getCount }) {
  const refs = useRef({});
  const [pill, setPill] = useState(null);

  useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[activeTab];
      if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [activeTab]);

  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      <div role="tablist" aria-label="Filter status pesanan" className="relative inline-flex gap-1 rounded-full border border-line bg-card p-1">
        {pill && (
          <span
            aria-hidden="true"
            className="absolute bottom-1 top-1 rounded-full bg-ink shadow-sm transition-[left,width] duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none"
            style={{ left: pill.left, width: pill.width }}
          />
        )}
        {STATUS_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => (refs.current[tab.id] = el)}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.id)}
              className={`relative z-10 inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-colors duration-300 sm:text-sm cursor-pointer ${focusRing} ${
                isActive ? 'text-page' : 'text-muted hover:text-ink'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`min-w-[22px] rounded-full px-1.5 text-center text-[11px] font-bold transition-colors duration-300 ${
                  isActive ? 'bg-page/20 text-page' : 'bg-line text-ink'
                }`}
              >
                {getCount(tab.id)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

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
    <SellerPage
      navbar={<SellerNavbar />}
      after={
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
      }
    >
      <PageTitle
        title="Pesanan Masuk"
        subtitle={`Daftar pesanan pembeli yang masuk untuk ${storeName}`}
        actions={
          <PillButton onClick={fetchOrders} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Perbarui Daftar</span>
          </PillButton>
        }
      />

      <AlertBanner variant="success">{successMessage}</AlertBanner>
      <AlertBanner variant="error">{errorMessage}</AlertBanner>

      <StatusTabs activeTab={activeTab} onChange={setActiveTab} getCount={getTabCount} />

      {loading && orders.length === 0 ? (
        <LoadingBlock text="Memuat pesanan..." />
      ) : filteredOrders.length === 0 ? (
        <EmptyBlock
          icon={<ShoppingBag className="h-6 w-6" />}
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
            <OrderCard key={order.id} order={order} isActionLoading={actionLoadingId === order.id} onUpdateStatus={handleUpdateStatus} />
          ))}
        </div>
      )}
    </SellerPage>
  );
}