import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ShoppingBag,
  RefreshCw,
  Download,
  History,
  Inbox,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Receipt,
} from 'lucide-react';
import SellerNavbar from '../../components/organisms/SellerNavbar.jsx';
import OrderCard from '../../components/organisms/OrderCard.jsx';
import AlertBanner from '../../components/atoms/AlertBanner.jsx';
import ConfirmModal from '../../components/molecules/ConfirmModal.jsx';
import {
  SellerPage,
  PageTitle,
  PillButton,
  PeriodSelect,
  SearchField,
  Tile,
  Chip,
  LoadingBlock,
  EmptyBlock,
  display,
  focusRing,
} from '../../components/molecules/SellerUI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSellerOrders } from '../../hooks/useSellerOrders.js';
import { useSalesHistory, HISTORY_STATUSES } from '../../hooks/useSalesHistory.js';
import { formatRupiah } from '../../utils/format.js';

// Orders that still need the seller to do something
const INBOX_TABS = [
  { id: 'ACTIVE', label: 'Semua Aktif' },
  { id: 'MENUNGGU_KONFIRMASI', label: 'Menunggu Konfirmasi' },
  { id: 'DIKONFIRMASI', label: 'Dikonfirmasi' },
];

const HISTORY_TABS = [
  { id: 'ALL', label: 'Semua' },
  { id: 'SELESAI', label: 'Selesai' },
  { id: 'DITOLAK', label: 'Ditolak' },
];

const VIEW_TABS = [
  { id: 'masuk', label: 'Pesanan Masuk', short: 'Masuk', icon: Inbox },
  { id: 'riwayat', label: 'Riwayat Penjualan', short: 'Riwayat', icon: History },
];

// Segmented pill control; the dark pill slides to the chosen tab (same feel as the navbar).
function PillTabs({ tabs, activeTab, onChange, getCount, ariaLabel, size = 'md' }) {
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
  }, [activeTab, tabs]);

  const height = size === 'lg' ? 'h-11 px-5 text-sm' : 'h-9 px-4 text-xs sm:text-sm';

  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      <div role="tablist" aria-label={ariaLabel} className="relative inline-flex gap-1 rounded-full border border-line bg-card p-1">
        {pill && (
          <span
            aria-hidden="true"
            className="absolute bottom-1 top-1 rounded-full bg-ink shadow-sm transition-[left,width] duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none"
            style={{ left: pill.left, width: pill.width }}
          />
        )}
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          const count = getCount ? getCount(tab.id) : null;
          return (
            <button
              key={tab.id}
              ref={(el) => (refs.current[tab.id] = el)}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.id)}
              className={`relative z-10 inline-flex items-center gap-2 whitespace-nowrap rounded-full font-semibold transition-colors duration-300 cursor-pointer ${height} ${focusRing} ${
                isActive ? 'text-page' : 'text-muted hover:text-ink'
              }`}
            >
              {Icon && <Icon className="h-4 w-4" />}
              {tab.short ? (
                <>
                  <span className="sm:hidden">{tab.short}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </>
              ) : (
                <span>{tab.label}</span>
              )}
              {count != null && (
                <span
                  className={`min-w-[22px] rounded-full px-1.5 text-center text-[11px] font-bold transition-colors duration-300 ${
                    isActive ? 'bg-page/20 text-page' : 'bg-line text-ink'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StatTile({ label, value, hint, inverted = false }) {
  return (
    <Tile className={inverted ? 'border-transparent bg-ink text-page' : ''}>
      <p className={`text-[11px] font-semibold uppercase tracking-wider ${inverted ? 'opacity-70' : 'text-muted'}`}>{label}</p>
      <p className="mt-3 whitespace-nowrap text-[20px] font-medium leading-none tracking-[-0.03em] sm:text-[30px]" style={display}>
        {value}
      </p>
      {hint && <p className={`mt-2 text-[11px] ${inverted ? 'opacity-70' : 'text-muted'}`}>{hint}</p>}
    </Tile>
  );
}

function HistoryStatus({ status }) {
  return status === 'SELESAI' ? <Chip tone="success">Selesai</Chip> : <Chip tone="error">Ditolak</Chip>;
}

const formatDate = (iso) =>
  new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// One finished order. Tap to see the items and the buyer's address.
function HistoryRow({ order, itemsSummary }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="border-b border-line last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3.5 text-left transition hover:bg-page/60 md:grid-cols-[150px_1fr_1.4fr_130px_100px_24px] cursor-pointer ${focusRing}`}
      >
        <span className="text-xs text-muted md:text-sm">{formatDate(order.created_at)}</span>
        <span className="justify-self-end text-sm font-semibold md:order-4 md:justify-self-start">
          {formatRupiah(order.total_amount)}
        </span>
        <span className="min-w-0 md:order-2">
          <span className="block truncate text-sm font-semibold">{order.customer_name}</span>
          <span className="block font-mono text-[11px] text-muted">#{order.id.slice(0, 8)}</span>
        </span>
        <span className="justify-self-end md:order-5 md:justify-self-start">
          <HistoryStatus status={order.status} />
        </span>
        <span className="col-span-2 truncate text-xs text-muted md:order-3 md:col-span-1">{itemsSummary(order)}</span>
        <ChevronDown
          className={`hidden h-4 w-4 text-muted transition-transform md:order-6 md:block ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="grid gap-4 bg-page/50 px-4 pb-4 pt-1 text-sm md:grid-cols-2">
          <ul className="max-w-sm space-y-1.5">
            {(order.items || []).map((it) => (
              <li key={it.id} className="flex justify-between gap-3">
                <span>
                  {it.quantity}x {it.product_name}
                </span>
                <span className="text-muted">{formatRupiah(it.subtotal)}</span>
              </li>
            ))}
          </ul>
          <div className="space-y-1 text-xs text-muted">
            <p>
              <span className="font-semibold text-ink">HP:</span> {order.customer_phone}
            </p>
            <p>
              <span className="font-semibold text-ink">Alamat:</span> {order.customer_address}
            </p>
            {order.notes && (
              <p>
                <span className="font-semibold text-ink">Catatan:</span> {order.notes}
              </p>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

// ?days=7|30|90|all dari tombol "Lihat riwayat" di Ringkasan; tanpa ?days tetap 30 hari seperti sebelumnya
const HISTORY_DAYS = { 7: '7', 30: '30', 90: '90', all: '' };

function SalesHistory({ orders, storeSlug, initialDays }) {
  const h = useSalesHistory(orders, { initialDays });
  const periodHint = h.days ? `${h.days} hari terakhir` : 'Semua waktu';

  if (h.historyCount === 0) {
    return (
      <EmptyBlock
        icon={<Receipt className="h-6 w-6" />}
        title="Belum ada riwayat penjualan"
        description="Pesanan yang sudah selesai atau ditolak akan tercatat di sini."
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Summary for the chosen period */}
      <section aria-label="Ringkasan penjualan" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Omzet" value={formatRupiah(h.summary.revenue)} hint={`Pesanan selesai, ${periodHint.toLowerCase()}`} inverted />
        <StatTile label="Pesanan Selesai" value={h.summary.completedCount} hint={periodHint} />
        <StatTile label="Rata-rata / Pesanan" value={formatRupiah(h.summary.averageOrder)} hint="Dari pesanan selesai" />
        <StatTile label="Ditolak" value={h.summary.rejectedCount} hint={periodHint} />
      </section>

      {/* Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <PillTabs
          tabs={HISTORY_TABS}
          activeTab={h.status}
          onChange={h.setStatus}
          ariaLabel="Filter status riwayat"
        />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchField
            value={h.query}
            onChange={h.setQuery}
            placeholder="Cari pembeli atau menu"
            ariaLabel="Cari riwayat penjualan"
            className="sm:w-72"
          />
          <div className="flex gap-2">
            <PeriodSelect value={h.days} onChange={h.setDays} ariaLabel="Filter periode riwayat" />
            <PillButton onClick={() => h.exportCsv(storeSlug)} disabled={h.filtered.length === 0} title="Unduh untuk Excel">
              <Download className="h-3.5 w-3.5" />
              <span>Unduh CSV</span>
            </PillButton>
          </div>
        </div>
      </div>

      {/* List */}
      {h.filtered.length === 0 ? (
        <EmptyBlock
          icon={<Receipt className="h-6 w-6" />}
          title="Tidak ada yang cocok"
          description="Coba ubah periode, status, atau kata pencarian."
        />
      ) : (
        <div className="overflow-hidden rounded-[28px] border border-line bg-card">
          <div className="hidden grid-cols-[150px_1fr_1.4fr_130px_100px_24px] gap-x-4 border-b border-line bg-page/60 px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-muted md:grid">
            <span>Tanggal</span>
            <span>Pembeli</span>
            <span>Item</span>
            <span>Total</span>
            <span>Status</span>
            <span />
          </div>
          <ul>
            {h.pageItems.map((order) => (
              <HistoryRow key={order.id} order={order} itemsSummary={h.itemsSummary} />
            ))}
          </ul>

          {h.totalPages > 1 && (
            <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-muted">
              <span>
                Halaman <strong className="text-ink">{h.page}</strong> dari <strong className="text-ink">{h.totalPages}</strong> (
                {h.filtered.length} pesanan)
              </span>
              <div className="flex gap-2">
                <PillButton onClick={() => h.setPage(h.page - 1)} disabled={h.page <= 1} aria-label="Halaman sebelumnya">
                  <ChevronLeft className="h-3.5 w-3.5" />
                </PillButton>
                <PillButton onClick={() => h.setPage(h.page + 1)} disabled={h.page >= h.totalPages} aria-label="Halaman berikutnya">
                  <ChevronRight className="h-3.5 w-3.5" />
                </PillButton>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function OrdersPage() {
  const { seller } = useAuth();
  const storeName = seller?.store?.name || 'Toko Anda';
  const storeSlug = seller?.store?.slug || 'toko';

  // ?tab=riwayat opens the history directly (shareable, survives refresh)
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get('tab') === 'riwayat' ? 'riwayat' : 'masuk';
  const setView = (id) => setSearchParams(id === 'riwayat' ? { tab: 'riwayat' } : {}, { replace: true });

  // ?status=MENUNGGU_KONFIRMASI membuka Pesanan Masuk dengan filter itu (dipakai tombol "Konfirmasi sekarang" di Ringkasan).
  // Sama seperti ?tab di atas: filter dibaca dari alamat dan ditulis kembali saat tab diganti.
  const statusFromUrl = searchParams.get('status');
  const inboxTab = INBOX_TABS.some((t) => t.id === statusFromUrl) ? statusFromUrl : 'ACTIVE';
  const setInboxTab = (id) => setSearchParams(id === 'ACTIVE' ? {} : { status: id }, { replace: true });

  const {
    orders,
    loading,
    actionLoadingId,
    errorMessage,
    successMessage,
    fetchOrders,
    handleUpdateStatus,
    rejectOrderId,
    cancelRejectOrder,
    confirmRejectOrder,
  } = useSellerOrders();

  // Inbox = everything not finished yet, oldest first so the longest-waiting buyer is on top
  const activeOrders = useMemo(
    () =>
      orders
        .filter((o) => !HISTORY_STATUSES.includes(o.status))
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at)),
    [orders]
  );
  const inboxOrders = inboxTab === 'ACTIVE' ? activeOrders : activeOrders.filter((o) => o.status === inboxTab);
  const inboxCount = (id) => (id === 'ACTIVE' ? activeOrders.length : activeOrders.filter((o) => o.status === id).length);
  const viewCount = (id) => (id === 'masuk' ? activeOrders.length : null);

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
        title={view === 'riwayat' ? 'Riwayat Penjualan' : 'Pesanan Masuk'}
        subtitle={
          view === 'riwayat'
            ? `Pesanan yang sudah selesai atau ditolak di ${storeName}`
            : `Pesanan pembeli yang perlu diproses di ${storeName}`
        }
        actions={
          <PillButton onClick={fetchOrders} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Perbarui</span>
          </PillButton>
        }
      />

      <PillTabs tabs={VIEW_TABS} activeTab={view} onChange={setView} getCount={viewCount} ariaLabel="Pilih tampilan pesanan" size="lg" />

      <AlertBanner variant="success">{successMessage}</AlertBanner>
      <AlertBanner variant="error">{errorMessage}</AlertBanner>

      {loading && orders.length === 0 ? (
        <LoadingBlock text="Memuat pesanan..." />
      ) : view === 'riwayat' ? (
        // key: ?days yang berubah (mis. tombol Lihat riwayat lagi) memulai ulang filter dengan periode itu
        <SalesHistory
          key={searchParams.get('days') || ''}
          orders={orders}
          storeSlug={storeSlug}
          initialDays={HISTORY_DAYS[searchParams.get('days')] ?? '30'}
        />
      ) : (
        <div className="space-y-5">
          <PillTabs tabs={INBOX_TABS} activeTab={inboxTab} onChange={setInboxTab} getCount={inboxCount} ariaLabel="Filter status pesanan" />

          {inboxOrders.length === 0 ? (
            <EmptyBlock
              icon={<ShoppingBag className="h-6 w-6" />}
              title={activeOrders.length === 0 ? 'Tidak ada pesanan yang perlu diproses' : 'Tidak ada pesanan di sini'}
              description={
                activeOrders.length === 0
                  ? 'Pesanan baru akan muncul di sini. Yang sudah selesai atau ditolak ada di Riwayat Penjualan.'
                  : `Tidak ada pesanan dengan status "${INBOX_TABS.find((t) => t.id === inboxTab)?.label}".`
              }
              action={
                activeOrders.length === 0 && orders.length > 0 ? (
                  <PillButton onClick={() => setView('riwayat')}>
                    <History className="h-3.5 w-3.5" />
                    <span>Lihat Riwayat</span>
                  </PillButton>
                ) : null
              }
            />
          ) : (
            <div className="space-y-3.5">
              {inboxOrders.map((order) => (
                <OrderCard key={order.id} order={order} isActionLoading={actionLoadingId === order.id} onUpdateStatus={handleUpdateStatus} />
              ))}
            </div>
          )}
        </div>
      )}
    </SellerPage>
  );
}