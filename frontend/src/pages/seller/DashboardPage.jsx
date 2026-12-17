import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Sparkles, RefreshCw, Copy, Check, Share2, ExternalLink } from 'lucide-react';

import SellerNavbar from '../../components/organisms/SellerNavbar.jsx';
import PromotionGeneratorModal from '../../components/organisms/PromotionGeneratorModal.jsx';
import StoreAppearanceSettings from '../../components/organisms/StoreAppearanceSettings.jsx';
import AlertBanner from '../../components/atoms/AlertBanner.jsx';
import EmailVerificationBanner from '../../components/organisms/EmailVerificationBanner.jsx';
import { SellerPage, PillButton, PeriodSelect, LoadingBlock, display, focusRing } from '../../components/molecules/SellerUI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSellerDashboard } from '../../hooks/useSellerDashboard.js';
import { useStoreInsights } from '../../hooks/useStoreInsights.js';
import { formatRupiah } from '../../utils/format.js';
import { generateBundlePromoDraft } from '../../utils/analyticsDeepDive.js';
import {
  buildWeeklyTodos,
  formatDayLabel,
  formatShortDate,
  formatShortNumber,
  formatTodayLine,
  pickStoreWide,
} from '../../utils/dasbor.js';
import apiClient from '../../api/client.js';
import './dasbor.css';

const smallPill = `inline-flex h-[34px] shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3.5 text-[12.5px] font-semibold transition cursor-pointer ${focusRing}`;

const STATUS_ROWS = [
  { key: 'SELESAI', label: 'Selesai', color: 'bg-ink' },
  { key: 'DIKONFIRMASI', label: 'Dikonfirmasi', color: 'bg-muted' },
  { key: 'MENUNGGU_KONFIRMASI', label: 'Menunggu', color: 'bg-[#D4A338]' },
  { key: 'DITOLAK', label: 'Ditolak', color: 'bg-[#C85A4B]' },
];

// Judul pita: menjelaskan cakupan angka di bawahnya (ikut filter atau seluruh toko)
function Band({ id, title, caption, children }) {
  return (
    <section aria-labelledby={id}>
      <div className="mb-2.5 ml-1 flex flex-wrap items-baseline gap-x-2.5">
        <h2 id={id} className="text-[15px] font-semibold">
          {title}
        </h2>
        <span className="text-[13px] text-muted">{caption}</span>
      </div>
      {children}
    </section>
  );
}

function CardTitle({ children }) {
  return (
    <h3 className="mb-2.5 text-[15px] font-medium" style={display}>
      {children}
    </h3>
  );
}

// Satu batang bertumpuk untuk empat status pesanan
function StatusBar({ counts }) {
  const rows = STATUS_ROWS.map((row) => ({ ...row, value: counts.find((c) => c.status === row.key)?.count || 0 }));
  const total = rows.reduce((sum, row) => sum + row.value, 0);

  return (
    <>
      <div
        role="img"
        aria-label={rows.map((row) => `${row.label} ${row.value}`).join(', ')}
        className={`mb-3 mt-1.5 flex h-3.5 gap-0.5 overflow-hidden rounded-full ${total ? '' : 'bg-line'}`}
      >
        {rows
          .filter((row) => row.value)
          .map((row) => (
            <span key={row.key} className={row.color} style={{ flex: row.value }} />
          ))}
      </div>
      {total ? (
        <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]">
          {rows.map((row) => (
            <li key={row.key} className="inline-flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${row.color}`} />
              {row.label} <b>{row.value}</b>
              <span className="text-muted">
                ({((row.value / total) * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%)
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-muted">Belum ada pesanan pada periode ini.</p>
      )}
    </>
  );
}

// Kartu yang menonjol: omzet 7 hari penuh terakhir, selisih, dan batang harian
function WeekHero({ comparison, trend }) {
  const diff = comparison.current_revenue - comparison.previous_revenue;
  const percent = comparison.previous_revenue ? Math.round((Math.abs(diff) / comparison.previous_revenue) * 100) : null;
  const hasRevenue = comparison.current_revenue || comparison.previous_revenue;
  const maxSales = Math.max(1, ...trend.map((d) => d.sales));
  const today = trend.find((d) => d.is_today);

  return (
    <div className="relative min-w-0 overflow-hidden rounded-[28px] bg-ink p-6 text-page lg:col-span-2">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_120%_at_100%_0%,rgb(var(--muted)/0.45)_0%,transparent_60%)]" />
      <div className="relative">
        <h3 className="mb-3 text-[15px] font-medium" style={display}>
          Omzet 7 hari terakhir (pesanan selesai)
        </h3>
        <p className="text-4xl font-medium leading-none tracking-[-0.035em] sm:text-[44px]" style={display}>
          {formatRupiah(comparison.current_revenue)}
        </p>
        <p className="mt-2 text-[13px] opacity-75">{comparison.current_completed_orders} pesanan selesai</p>
        {!hasRevenue ? (
          <p className="mt-3 text-sm font-medium opacity-75">Belum ada pembanding. Selisih muncul setelah ada penjualan.</p>
        ) : diff === 0 ? (
          <p className="mt-3 text-sm font-medium opacity-75">Sama dengan minggu lalu</p>
        ) : (
          <p
            className={`mt-3 text-sm font-semibold ${
              diff < 0 ? 'text-[#E08A7D] dark:text-[#9E3B2A]' : 'text-[#8CC490] dark:text-[#2F6B3A]'
            }`}
          >
            {diff < 0 ? '▼ Turun ' : '▲ Naik '}
            {percent !== null ? `${percent}%` : formatRupiah(Math.abs(diff))} dari minggu lalu (
            {formatRupiah(comparison.previous_revenue)})
          </p>
        )}

        <div
          role="img"
          aria-label={`Omzet harian: ${trend
            .map((d) => `${formatDayLabel(d.date)} ${d.is_today ? 'berjalan' : formatRupiah(d.sales)}`)
            .join(', ')}`}
          className="mt-5 grid h-[130px] grid-cols-8 items-end gap-1 sm:gap-2"
        >
          {trend.map((d) => {
            // "Kam 10" jadi dua baris (hari, tanggal) di layar sempit, lihat .v7-hari di dasbor.css
            const [hari, tanggal] = d.is_today ? ['Hari', 'ini'] : formatDayLabel(d.date).split(' ');
            return (
              <div key={d.date} className="flex h-full min-w-0 flex-col items-center justify-end gap-1.5 text-[10.5px] sm:text-[11.5px]">
                <b className="whitespace-nowrap font-semibold">{d.is_today ? 'berjalan' : formatShortNumber(d.sales)}</b>
                <span
                  className={`block min-h-[3px] w-full max-w-[34px] rounded-t-lg ${d.is_today ? 'v7-bar-berjalan' : 'bg-page/80'}`}
                  style={{ height: d.is_today ? 0 : `${(d.sales / maxSales) * 100}%` }}
                />
                <small className="v7-hari whitespace-nowrap text-center text-[1em] opacity-75">
                  <span>{hari}</span> <span>{tanggal}</span>
                </small>
              </div>
            );
          })}
        </div>
        {/* Hari ini belum selesai, jadi tidak digambar sebagai batang; angkanya ditulis di sini */}
        {today && (
          <p className="mt-3 border-t border-page/15 pt-3 text-[13px] font-medium">{formatTodayLine(today)}</p>
        )}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { seller } = useAuth();
  return <DashboardContent key={seller?.store?.id || 'no-store'} store={seller?.store} />;
}

function DashboardContent({ store }) {
  const navigate = useNavigate();
  const storeName = store?.name || 'Toko Anda';
  const storeSlug = store?.slug || '';
  // Tautan publik toko, otomatis pakaiby.com/<slug> di produksi dan localhost di lokal
  const storeUrl = storeSlug ? `${window.location.origin}/${encodeURIComponent(storeSlug)}` : '';
  const storeUrlLabel = storeSlug ? `${window.location.host}/${storeSlug}` : '';

  const {
    summary,
    summaryIsStoreWide,
    products,
    days,
    setDays,
    category,
    setCategory,
    loading,
    error,
    fetchDashboardData,
  } = useSellerDashboard();
  const filterActive = Boolean(days || category);
  // Tanpa filter, ringkasan utama sudah sama dengan ringkasan seluruh toko, jadi tidak diambil dua kali.
  const insights = useStoreInsights({ withDeepDive: true, withSummary: filterActive });
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [copied, setCopied] = useState(null);

  const refresh = () => {
    fetchDashboardData(days);
    insights.reload();
  };
  const copyText = (key, text) => {
    navigator.clipboard?.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2500);
  };

  // Bagikan tautan toko: menu bagikan bawaan ponsel, atau WhatsApp di desktop
  const shareStoreLink = async () => {
    if (!storeUrl) return;
    const text = `Yuk pesan di ${storeName}!`;
    if (navigator.share) {
      try {
        await navigator.share({ title: storeName, text, url: storeUrl });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return; // pengguna menutup menu bagikan
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${storeUrl}`)}`, '_blank', 'noopener,noreferrer');
  };

  const periodLabel = days ? `${days} hari terakhir` : 'semua waktu';
  const counts = summary?.status_counts || [];
  const topProduct = summary?.top_products?.[0];
  const comparison = summary?.period_comparison;

  // Saran selalu dari data seluruh toko, tidak ikut filter di atas
  const storeWide = pickStoreWide({ summary, summaryIsStoreWide, insightsSummary: insights.summary });
  // Pesanan menunggu adalah pekerjaan yang belum selesai, jadi dihitung dari seluruh toko tanpa filter.
  // Pesanan lama yang belum dijawab justru paling mudah tersembunyi oleh filter periode.
  const pending = storeWide ? storeWide.pending_orders || 0 : null;
  const storeWideRejected = storeWide?.status_counts?.find((c) => c.status === 'DITOLAK')?.count || 0;
  const todos =
    storeWide && insights.deepDive
      ? buildWeeklyTodos({
          heatmap: insights.deepDive.heatmap,
          baskets: insights.deepDive.basket_cooccurrence,
          lowProducts: storeWide.low_performing_products,
          validOrders: storeWide.total_orders - storeWideRejected,
        })
      : null;

  const todoButton = `${smallPill} border border-line bg-card text-ink hover:bg-line dark:bg-card`;
  const todoActions = {
    jadwal: () => (
      <button type="button" onClick={() => navigate('/seller/analytics#jadwal')} className={todoButton}>
        Lihat jadwal ramai
      </button>
    ),
    promo: (todo) => (
      <button type="button" onClick={() => copyText('promo', generateBundlePromoDraft(todo.combo, storeName))} className={todoButton}>
        {copied === 'promo' ? 'Tersalin!' : 'Salin promo WA'}
      </button>
    ),
    menu: () => (
      <button type="button" onClick={() => navigate('/seller/products')} className={todoButton}>
        Buka menu
      </button>
    ),
    tautan: () => (
      <button type="button" onClick={() => copyText('tautan', `${window.location.origin}/${storeSlug}`)} className={todoButton}>
        {copied === 'tautan' ? 'Tersalin!' : 'Salin tautan toko'}
      </button>
    ),
    tagline: () => (
      <button type="button" onClick={() => document.getElementById('tampilan-toko')?.scrollIntoView({ behavior: 'smooth' })} className={todoButton}>
        Atur tagline
      </button>
    ),
  };
  // Toko tanpa riwayat: belum ada saran dari data, jadi tampilkan langkah awal
  const firstSteps = [
    {
      action: 'tautan',
      title: 'Bagikan tautan tokomu',
      detail: `Belum ada pesanan, jadi belum ada saran dari data. Bagikan /${storeSlug} ke status atau chat WhatsApp pelanggan.`,
    },
    { action: 'menu', title: 'Lengkapi foto dan deskripsi menu', detail: 'Menu dengan foto dan deskripsi lebih mudah dipilih pembeli.' },
    {
      action: 'tagline',
      title: 'Tulis tagline banner toko',
      detail: 'Satu kalimat yang tampil besar di halaman tokomu. Pengaturannya ada di bagian bawah halaman ini.',
    },
  ];
  const todoList = todos && (todos.length ? todos : firstSteps);

  // Pengaturan tampilan baru ditampilkan setelah angka di atasnya selesai dimuat (atau gagal).
  // Kalau tampil lebih dulu, bagian ini terdorong jauh ke bawah saat ringkasan dan saran muncul
  // (layout shift, mengganggu dan bikin salah klik).
  const insightsSettled = Boolean(insights.summary || insights.deepDive || insights.error);
  const contentSettled = Boolean(summary || error) && insightsSettled;

  return (
    <SellerPage
      navbar={<SellerNavbar />}
      mainClassName="dasbor-v7"
      // Jendela promosi di luar <main>, supaya memakai warna FS seperti semula
      after={<PromotionGeneratorModal isOpen={promoModalOpen} onClose={() => setPromoModalOpen(false)} products={products} />}
    >
      <EmailVerificationBanner />

      {/* Judul toko, filter di kiri dan aksi di kanan */}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[28px] font-medium leading-tight tracking-[-0.03em] sm:text-[32px]" style={display}>
              {storeName}
            </h1>
          </div>
          <p className="mt-1.5 text-sm text-muted">Ringkasan penjualan, pesanan masuk, dan saran untuk minggu ini.</p>
          {/* Tautan toko selalu terlihat, supaya seller langsung tahu alamat tokonya dan bisa membagikannya */}
          {storeSlug && (
            <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Tautan tokomu">
              <span className="inline-flex h-[34px] max-w-full items-center rounded-full border border-line bg-card px-3.5 font-mono text-[12px] text-ink">
                <span className="truncate" title={storeUrl}>{storeUrlLabel}</span>
              </span>
              <button type="button" onClick={() => copyText('tautan-atas', storeUrl)} className={todoButton} aria-live="polite">
                {copied === 'tautan-atas' ? <Check className="mr-1.5 h-3.5 w-3.5" /> : <Copy className="mr-1.5 h-3.5 w-3.5" />}
                {copied === 'tautan-atas' ? 'Tersalin!' : 'Salin tautan'}
              </button>
              <button type="button" onClick={shareStoreLink} className={todoButton}>
                <Share2 className="mr-1.5 h-3.5 w-3.5" />
                Bagikan
              </button>
              <a href={storeUrl} target="_blank" rel="noopener noreferrer" className={todoButton}>
                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                Buka toko
              </a>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PeriodSelect value={days} onChange={setDays} ariaLabel="Filter periode ringkasan" short />
          <select
            aria-label="Filter kategori ringkasan"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={`h-10 cursor-pointer rounded-full border border-line bg-card px-4 pr-8 text-xs font-semibold text-ink hover:bg-line sm:text-sm ${focusRing}`}
          >
            <option value="">Semua kategori</option>
            {(summary?.available_categories || []).map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <PillButton onClick={refresh} disabled={loading} aria-label="Segarkan data" title="Segarkan data" className="!w-10 !px-0">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </PillButton>
          <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
          {/* Satu tombol utama per ukuran layar: di layar lebar "Tulis promosi" hitam; di ponsel (navbar di menu
              tiga garis) "Daftar pesanan" yang hitam, jadi "Tulis promosi" tetap bergaris */}
          <PillButton
            onClick={() => setPromoModalOpen(true)}
            className="md:border-transparent md:bg-ink md:text-page md:hover:bg-ink md:hover:opacity-90"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Tulis promosi
          </PillButton>
          {/* Hanya saat navbar tersembunyi (< md, sama dengan SellerNavbar); di layar lebar navbar sudah memuat Pesanan */}
          <Link
            to="/seller/orders"
            className={`inline-flex h-10 items-center md:hidden gap-1.5 whitespace-nowrap rounded-full bg-ink px-4 text-xs font-semibold text-page hover:opacity-90 sm:text-sm ${focusRing}`}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            Daftar pesanan
          </Link>
        </div>
      </div>

      {loading && !summary && <LoadingBlock text="Memuat data toko..." />}
      <AlertBanner variant="error">{error || insights.error}</AlertBanner>

      {summary && (
        <>
          <Band id="pita-ringkasan" title="Ringkasan" caption={`Mengikuti filter: ${periodLabel}, ${category || 'semua kategori'}`}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="v7-utama sm:col-span-2">
                <CardTitle>Omzet (pesanan selesai)</CardTitle>
                {/* flex-wrap: di ponsel tombol turun ke baris berikutnya, angka tetap satu baris */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <p className="whitespace-nowrap text-4xl font-medium leading-none tracking-[-0.035em] sm:text-[44px]" style={display}>
                    {formatRupiah(summary.total_revenue)}
                  </p>
                  {/* Ke Riwayat Penjualan dengan periode yang sama, supaya angka omzetnya bisa dicocokkan.
                      Disembunyikan saat filter kategori aktif, karena Riwayat tidak punya filter kategori. */}
                  {!category && (
                    <Link
                      to={`/seller/orders?tab=riwayat&days=${days || 'all'}`}
                      className={`${smallPill} border border-line bg-page text-ink hover:bg-line`}
                    >
                      Lihat riwayat
                    </Link>
                  )}
                </div>
                <p className="mt-2 text-[13px] text-muted">
                  {summary.total_orders
                    ? `${summary.completed_orders} pesanan selesai${category ? `, hanya item ${category}` : ''}`
                    : filterActive
                      ? 'Belum ada pesanan pada filter ini.'
                      : 'Belum ada pesanan. Angka muncul otomatis setelah pesanan pertama masuk.'}
                </p>
              </div>

              <div className="v7-utama">
                <CardTitle>Menu terlaris</CardTitle>
                <p className="text-2xl font-medium leading-tight tracking-[-0.02em]" style={display}>
                  {topProduct?.product_name || 'Belum ada'}
                </p>
                <p className="mt-2 text-[13px] text-muted">
                  {topProduct ? `${topProduct.quantity} porsi terjual` : filterActive ? 'Belum ada pesanan pada filter ini' : 'Belum ada pesanan'}
                </p>
              </div>

              <div className="v7-utama">
                <CardTitle>Perlu dikonfirmasi</CardTitle>
                <div className="flex items-center justify-between gap-2.5">
                  <p className="text-[32px] font-medium leading-none tracking-[-0.03em]" style={display}>
                    {pending ?? '–'}
                  </p>
                  {/* Bergaris seperti tombol kartu lain; langsung membuka filter Menunggu Konfirmasi dan hanya
                      muncul bila ada pesanan menunggu, jadi berbeda dari tautan Pesanan di navbar */}
                  {pending > 0 && (
                    <Link
                      to="/seller/orders?status=MENUNGGU_KONFIRMASI"
                      className={`${smallPill} border border-line bg-page text-ink hover:bg-line`}
                    >
                      Konfirmasi sekarang
                    </Link>
                  )}
                </div>
                <p className="mt-2 text-[13px] text-muted">
                  {pending === null
                    ? insights.error
                      ? 'Belum bisa dimuat. Tekan tombol segarkan untuk mencoba lagi.'
                      : 'Memuat pesanan yang menunggu...'
                    : pending
                      ? `Pesanan menunggu jawabanmu${filterActive ? ', dari seluruh toko (tidak ikut filter)' : ''}.`
                      : `Semua pesanan sudah dijawab${filterActive ? ', di seluruh toko' : ''}.`}
                </p>
              </div>

              <div className="v7-utama sm:col-span-2 lg:col-span-4">
                <CardTitle>Status pesanan</CardTitle>
                <StatusBar counts={counts} />
              </div>
            </div>
          </Band>

          {comparison && (
            <Band
              id="pita-minggu"
              title="Minggu ini"
              caption={`Seluruh toko, ${formatShortDate(comparison.current_start)} sampai ${formatShortDate(comparison.current_end, -1)} (7 hari penuh), tidak terpengaruh filter`}
            >
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
                <WeekHero comparison={comparison} trend={summary.week_trend || []} />

                <div className="v7-rinci lg:col-span-2">
                  <CardTitle>{todos && !todos.length ? 'Langkah awal untuk toko baru' : 'Saran untuk minggu ini'}</CardTitle>
                  {todoList ? (
                    <ul className="grid gap-2.5">
                      {todoList.map((todo) => (
                        <li
                          key={todo.title}
                          className="flex flex-col gap-3 rounded-[20px] border border-line bg-card px-4 py-3.5 dark:bg-page sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <p className="text-sm font-bold">{todo.title}</p>
                            <p className="mt-0.5 text-[13px] text-muted">{todo.detail}</p>
                          </div>
                          <div className="shrink-0">{todoActions[todo.action](todo)}</div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[13px] text-muted">{insights.error ? 'Saran belum bisa dimuat.' : 'Menyiapkan saran...'}</p>
                  )}
                </div>
              </div>
            </Band>
          )}
        </>
      )}

      {/* Pengaturan tampilan toko, dipisah paling bawah */}
      {store && contentSettled && (
        <div id="tampilan-toko">
          <Band id="pita-tampilan" title="Tampilan toko" caption="Pengaturan, bukan angka penjualan">
            <StoreAppearanceSettings store={store} onSave={({ tagline }) => apiClient.patch('/stores/me', { tagline })} />
          </Band>
        </div>
      )}
    </SellerPage>
  );
}
