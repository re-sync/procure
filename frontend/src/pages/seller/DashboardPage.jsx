import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  Sparkles,
  RefreshCw,
  Loader2,
  ArrowUpRight,
  Clock,
  CheckCircle,
  Award,
  AlertTriangle,
  UtensilsCrossed,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

import SellerNavbar from '../../components/organisms/SellerNavbar.jsx';
import PromotionGeneratorModal from '../../components/organisms/PromotionGeneratorModal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useSellerDashboard } from '../../hooks/useSellerDashboard.js';
import { formatRupiah } from '../../utils/format.js';
import apiClient from '../../api/client.js';
import StoreAppearanceSettings from '../../components/organisms/StoreAppearanceSettings.jsx';

const display = { fontFamily: "'Inter Tight', 'Inter', sans-serif" };
const body = { fontFamily: "'Inter', system-ui, sans-serif" };

// Chart colours from the palette. Recharts needs real colour values, so they switch with the theme here.
const CHART = {
  light: { line: '#4A443B', bar: '#CFC6B1', barHot: '#4A443B', grid: '#DED6C1', tick: '#6E685F', tipBg: '#FAF7F0', tipBorder: '#DED6C1', tipText: '#1C1A17' },
  dark: { line: '#EBE2CC', bar: '#4A443B', barHot: '#EBE2CC', grid: '#33302B', tick: '#B7B09E', tipBg: '#1C1A17', tipBorder: '#33302B', tipText: '#FAF7F0' },
};

const pill =
  'inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition sm:text-sm ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4A7C9B] cursor-pointer';
const pillOutline = `${pill} border border-line bg-card text-ink hover:bg-line`;
const pillSolid = `${pill} bg-ink text-page hover:opacity-90`;

// Bento tile: rounded block on the page. Dark mode = Black 2 tiles on Black 1, light mode = Grey 5 on cream.
function Tile({ title, action, className = '', delay = 0, children }) {
  return (
    <section
      className={`flex flex-col rounded-[28px] border border-line bg-card p-5 ${className}`}
    >
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h3 className="text-[15px] font-medium tracking-[-0.01em] text-ink" style={display}>{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

// Small round arrow button in a tile's corner (like the reference). Pass `to` to make it a link.
function CornerLink({ to, label, inverted = false }) {
  const cls = `flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
    inverted ? 'border-page/20 text-page hover:bg-page/10' : 'border-line text-ink hover:bg-line'
  }`;
  return (
    <Link to={to} aria-label={label} className={cls}>
      <ArrowUpRight className="h-4 w-4" />
    </Link>
  );
}

function Badge({ children, className = '' }) {
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${className}`}>{children}</span>;
}

// Half-circle gauge showing how many orders were completed.
function Gauge({ percent }) {
  const p = Math.max(0, Math.min(100, percent || 0));
  const r = 80;
  const len = Math.PI * r;
  return (
    <svg viewBox="0 0 200 110" className="w-full max-w-[220px]" aria-hidden="true">
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="rgb(var(--line))" strokeWidth="18" strokeLinecap="round" />
      <path
        d="M20 100 A80 80 0 0 1 180 100"
        fill="none"
        stroke="rgb(var(--ink))"
        strokeWidth="18"
        strokeLinecap="round"
        strokeDasharray={`${(len * p) / 100} ${len}`}
        className="transition-[stroke-dasharray] duration-700"
      />
    </svg>
  );
}

// Last data shown on the dashboard, kept for the session (see below)
let dashboardCache = null;

// Tanggal singkat untuk rentang pembanding, contoh "24 Nov". Memakai WIB seperti perhitungan backend.
// offsetDays = -1 untuk batas akhir eksklusif, agar label menunjukkan tanggal terakhir yang dihitung.
function formatShortDate(iso, offsetDays = 0) {
  const date = new Date(new Date(iso).getTime() + offsetDays * 24 * 60 * 60 * 1000);
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' });
}

// Selisih bertanda beserta warnanya: naik hijau, turun merah, tetap abu-abu
function formatChange(value, formatter = (v) => v) {
  if (value > 0) return { text: `+${formatter(value)}`, className: 'text-[#4E8752] dark:text-[#8CC490]' };
  if (value < 0) return { text: `-${formatter(Math.abs(value))}`, className: 'text-[#C85A4B] dark:text-[#E08A7D]' };
  return { text: 'Tetap', className: 'text-muted' };
}

export default function DashboardPage() {
  const { seller } = useAuth();
  const { theme } = useTheme();
  const c = CHART[theme === 'dark' ? 'dark' : 'light'];
  const storeName = seller?.store?.name || 'Toko Anda';
  const storeSlug = seller?.store?.slug || '';

  const {
    summary: liveSummary,
    products: liveProducts,
    days,
    setDays,
    category,
    setCategory,
    loading,
    error,
    formattedSalesTrend: liveTrend,
    formattedBusyHours: liveHours,
    fetchDashboardData,
  } = useSellerDashboard();

  // Keep the last loaded data between visits, so coming back shows it instantly while it refreshes
  // (no loading spinner and no second reveal when the fresh data lands).
  if (liveSummary) dashboardCache = { liveSummary, liveTrend, liveHours, liveProducts };
  const summary = liveSummary ?? dashboardCache?.liveSummary;
  const formattedSalesTrend = liveSummary ? liveTrend : dashboardCache?.liveTrend ?? liveTrend;
  const formattedBusyHours = liveSummary ? liveHours : dashboardCache?.liveHours ?? liveHours;
  const products = liveSummary ? liveProducts : dashboardCache?.liveProducts ?? liveProducts;
  const [promoModalOpen, setPromoModalOpen] = useState(false);

  const tooltipStyle = {
    backgroundColor: c.tipBg,
    border: `1px solid ${c.tipBorder}`,
    borderRadius: '12px',
    color: c.tipText,
    fontSize: '12px',
  };
  const tick = { fontSize: 11, fill: c.tick };

  // Derived numbers for the gauge and the mini bars
  const total = Number(summary?.total_orders) || 0;
  const completed = Number(summary?.completed_orders) || 0;
  const pending = Number(summary?.pending_orders) || 0;
  const rejected = Math.round((total * (Number(summary?.rejection_rate) || 0)) / 100);
  const completedPct = total ? Math.round((completed / total) * 100) : 0;
  const trend = formattedSalesTrend || [];
  const maxSale = Math.max(1, ...trend.map((d) => Number(d.sales) || 0));
  const hours = formattedBusyHours || [];
  const maxHour = Math.max(0, ...hours.map((h) => Number(h.count) || 0));
  const menu = (products || []).slice(0, 6);
  const periodLabel = days ? `${days} hari terakhir` : 'Semua waktu';

  return (
    <div className="flex min-h-screen flex-col bg-page text-ink antialiased" style={body}>
      <SellerNavbar />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Header toko */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[28px] font-medium leading-tight tracking-[-0.03em] text-ink sm:text-[36px]" style={display}>
                {storeName}
              </h1>
              {storeSlug && (
                <span className="rounded-full border border-line bg-card px-2.5 py-0.5 font-mono text-xs text-muted">/{storeSlug}</span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted sm:text-sm">
              Ringkasan penjualan, pesanan masuk, dan pembuatan materi promosi WhatsApp.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter periode ringkasan"
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className={`${pillOutline} pr-8 focus:outline-none focus:ring-2 focus:ring-brand/20`}
            >
              <option value="">Semua Waktu</option>
              <option value="7">7 Hari Terakhir</option>
              <option value="30">30 Hari Terakhir</option>
              <option value="90">90 Hari Terakhir</option>
            </select>
            <select
              aria-label="Filter kategori ringkasan"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={`${pillOutline} pr-8 focus:outline-none focus:ring-2 focus:ring-brand/20`}
            >
              <option value="">Semua Kategori</option>
              {(summary?.available_categories || []).map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <button onClick={() => fetchDashboardData(days)} disabled={loading} className={pillOutline} title="Perbarui Data">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
            <button onClick={() => setPromoModalOpen(true)} className={pillOutline}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>Tulis Promosi</span>
            </button>
            <Link to="/seller/orders" className={pillSolid}>
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Daftar Pesanan</span>
            </Link>
          </div>
        </div>

        {loading && !summary && (
          <div className="py-16 text-center">
            <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-muted" />
            <p className="text-xs text-muted">Memuat data toko...</p>
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-[#C85A4B]/40 bg-[#C85A4B]/10 p-4 text-xs text-[#C85A4B] sm:text-sm">{error}</div>
        )}

        {summary && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Row 1, col 1: total orders */}
            <Tile title="Total Pesanan" action={<CornerLink to="/seller/orders" label="Lihat pesanan" />} delay={0}>
              <p className="mt-auto text-[32px] font-medium leading-none tracking-[-0.03em]" style={display}>{total}</p>
              <div className="mt-3">
                <Badge className="bg-[#D4A338]/20 text-[#B58A22] dark:text-[#E3BB5C]">{pending} menunggu konfirmasi</Badge>
              </div>
            </Tile>

            {/* Row 1, cols 2-3: bright highlight card (inverts with the theme) */}
            <section
              className="group relative flex flex-col overflow-hidden rounded-[28px] bg-ink p-6 text-page sm:col-span-2"
            >
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_120%_at_100%_0%,rgb(var(--muted)/0.45)_0%,transparent_60%)]" />
              {/* Shine: a soft diagonal band sweeps across on every hover (snaps back instantly on leave) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -translate-x-full skew-x-[-20deg] bg-[linear-gradient(90deg,transparent_0%,rgba(250,247,240,0.32)_50%,transparent_100%)] dark:bg-[linear-gradient(90deg,transparent_0%,rgba(183,176,158,0.55)_50%,transparent_100%)] transition-none group-hover:translate-x-[300%] group-hover:transition-transform group-hover:duration-1000 group-hover:ease-in-out motion-reduce:hidden"
              />
              <div className="relative flex items-center justify-between">
                <h3 className="text-[15px] font-medium" style={display}>Total Omzet</h3>
                <CornerLink to="/seller/orders" label="Lihat pesanan" inverted />
              </div>
              <div className="relative mt-6 flex flex-wrap items-end justify-between gap-6">
                <div>
                  <p className="text-[40px] font-medium leading-none tracking-[-0.035em] sm:text-[52px]" style={display}>
                    {formatRupiah(summary.total_revenue)}
                  </p>
                  <p className="mt-2 text-xs opacity-75">
                    {category ? `Item kategori ${category}, pesanan tidak ditolak` : 'Pesanan yang tidak ditolak'}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Badge className="bg-page/15 text-page">{periodLabel}</Badge>
                    <Badge className="bg-page/15 text-page">{completed} pesanan berhasil</Badge>
                  </div>
                </div>
                {/* Mini bars from the sales trend */}
                <div className="flex h-16 items-end gap-1" aria-hidden="true">
                  {trend.slice(-14).map((d, i) => (
                    <span
                      key={i}
                      className="w-1.5 rounded-full bg-page/70"
                      style={{ height: `${Math.max(8, ((Number(d.sales) || 0) / maxSale) * 100)}%` }}
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* Col 4, rows 1-3: menu list */}
            <Tile
              title="Menu Toko"
              action={storeSlug ? <CornerLink to={`/${storeSlug}`} label="Lihat etalase" /> : null}
              className="sm:col-span-2 lg:col-span-1 lg:row-span-3"
              delay={80}
            >
              {menu.length === 0 ? (
                <p className="text-xs text-muted">Belum ada menu.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {menu.map((p, i) => (
                    <li key={p.id ?? i} className="flex items-center gap-3 py-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-page">
                        {p.image_url ? (
                          <img src={p.image_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <UtensilsCrossed className="h-4 w-4 text-muted" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{p.name ?? p.title ?? 'Menu'}</p>
                        {p.category && <p className="truncate text-[11px] text-muted">{p.category}</p>}
                      </div>
                      {p.price != null && <p className="shrink-0 text-sm font-semibold">{formatRupiah(p.price)}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </Tile>

            {/* Row 2 */}
            <Tile title="Pesanan Selesai" action={<CheckCircle className="h-5 w-5 text-[#4E8752]" />} delay={120}>
              <p className="mt-auto text-[32px] font-medium leading-none tracking-[-0.03em]" style={display}>{completed}</p>
              <p className="mt-2 text-[11px] text-muted">Transaksi tuntas</p>
            </Tile>

            <Tile title="Menu Terlaris" action={<Award className="h-5 w-5 text-[#D4A338]" />} delay={160}>
              <p
                className="mt-auto truncate text-xl font-medium tracking-[-0.02em]"
                style={display}
                title={summary.top_selling_product || 'Belum ada'}
              >
                {summary.top_selling_product || 'Belum ada pesanan'}
              </p>
              <p className="mt-2 text-[11px] text-muted">Paling sering dipesan</p>
            </Tile>

            <Tile title="Tingkat Penolakan" action={<AlertTriangle className="h-5 w-5 text-[#C85A4B]" />} delay={200}>
              <p className="mt-auto text-[32px] font-medium leading-none tracking-[-0.03em]" style={display}>
                {String(summary.rejection_rate).replace('.', ',')}%
              </p>
              <p className="mt-2 text-[11px] text-muted">Pesanan ditolak</p>
            </Tile>

            {/* Rows 3-4, col 1: gauge */}
            <Tile title="Status Pesanan" className="lg:row-span-2" delay={240}>
              <div className="flex flex-1 flex-col items-center justify-center">
                <div className="relative flex w-full justify-center">
                  <Gauge percent={completedPct} />
                  <div className="absolute bottom-0 text-center">
                    <p className="text-[28px] font-medium leading-none tracking-[-0.03em]" style={display}>{completedPct}%</p>
                    <p className="mt-1 text-[11px] text-muted">selesai</p>
                  </div>
                </div>
              </div>
              <ul className="mt-5 space-y-2 text-xs">
                {[
                  { label: 'Selesai', value: completed, dot: 'bg-ink' },
                  { label: 'Menunggu', value: pending, dot: 'bg-[#D4A338]' },
                  { label: 'Ditolak', value: rejected, dot: 'bg-[#C85A4B]' },
                ].map((row) => (
                  <li key={row.label} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-muted">
                      <span className={`h-2 w-2 rounded-full ${row.dot}`} />
                      {row.label}
                    </span>
                    <span className="font-semibold">{row.value}</span>
                  </li>
                ))}
              </ul>
            </Tile>

            {/* Row 3, cols 2-3: busy hours */}
            <Tile
              title="Jam Ramai (WIB)"
              action={<Clock className="h-4 w-4 text-muted" />}
              className="sm:col-span-2"
              delay={280}
            >
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hours} margin={{ top: 10, right: 0, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={c.grid} />
                    <XAxis dataKey="displayHour" interval={3} tick={tick} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={tick} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: c.grid, opacity: 0.35 }}
                      contentStyle={tooltipStyle}
                      labelStyle={{ color: c.tipText }}
                      itemStyle={{ color: c.tipText }}
                      formatter={(val) => [`${val} Pesanan`, 'Jumlah']}
                      labelFormatter={(label) => `Jam: ${label}`}
                    />
                    <Bar dataKey="count" radius={[8, 8, 8, 8]} isAnimationActive={false}>
                      {hours.map((h, i) => (
                        <Cell key={i} fill={maxHour > 0 && Number(h.count) === maxHour ? c.barHot : c.bar} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Tile>

            {/* Row 4, cols 2-3: sales trend */}
            <Tile title={`Tren Penjualan ${days ? `${days} Hari` : '7 Hari'}`} className="sm:col-span-2" delay={320}>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trend} margin={{ top: 10, right: 0, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={c.line} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={c.line} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={c.grid} />
                    <XAxis dataKey="displayDate" tick={tick} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={tick}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      labelStyle={{ color: c.tipText }}
                      itemStyle={{ color: c.tipText }}
                      formatter={(val) => [formatRupiah(val), 'Omzet']}
                      labelFormatter={(label) => `Tanggal: ${label}`}
                    />
                    <Area type="monotone" dataKey="sales" stroke={c.line} strokeWidth={2.5} fillOpacity={1} fill="url(#salesGradient)" isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Tile>

            {/* Row 4, col 4: insight as a "card" (dark beige gradient, same in both modes) */}
            <section
              className="relative flex min-h-[200px] flex-col justify-between overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#6E685F_0%,#4A443B_45%,#1C1A17_100%)] p-5 text-[#FAF7F0] sm:col-span-2 lg:col-span-1"
            >
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#FAF7F0]/10 blur-2xl" />
              <div className="relative flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#CFC6B1]">
                  Catatan Penjualan{category ? ' (seluruh toko)' : ''}
                </span>
                <Sparkles className="h-4 w-4" />
              </div>
              <p className="relative mt-4 text-sm leading-relaxed">
                {summary.actionable_insight || 'Belum ada catatan. Data akan muncul setelah ada pesanan.'}
              </p>
              <button
                onClick={() => setPromoModalOpen(true)}
                className="relative mt-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-[#FAF7F0] px-4 py-2 text-xs font-semibold text-[#1C1A17] transition hover:bg-[#EBE2CC] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Tulis Promosi
              </button>
            </section>

            {/* Row 5, cols 1-2: last 7 days vs the 7 before (store-wide, ignores filters) */}
            {summary.period_comparison && (() => {
              const cmp = summary.period_comparison;
              const revenueChange = formatChange(cmp.revenue_change, formatRupiah);
              const ordersChange = formatChange(cmp.valid_orders_change, (v) => `${v} pesanan`);
              return (
                <Tile title="7 Hari Terakhir vs 7 Hari Sebelumnya" className="sm:col-span-2">
                  <p className="-mt-2 mb-3 text-[11px] text-muted">
                    Pesanan valid seluruh toko, dihitung dari hari ini dan tidak terpengaruh filter
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-line text-left text-muted">
                          <th className="py-2 font-medium"></th>
                          <th className="py-2 font-medium">
                            {formatShortDate(cmp.current_start)} - {formatShortDate(cmp.current_end)}
                          </th>
                          <th className="py-2 font-medium">
                            {formatShortDate(cmp.previous_start)} - {formatShortDate(cmp.previous_end, -1)}
                          </th>
                          <th className="py-2 font-medium">Selisih</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-line">
                          <td className="py-2.5 text-muted">Omzet</td>
                          <td className="py-2.5 font-semibold">{formatRupiah(cmp.current_revenue)}</td>
                          <td className="py-2.5">{formatRupiah(cmp.previous_revenue)}</td>
                          <td className={`py-2.5 font-semibold ${revenueChange.className}`}>{revenueChange.text}</td>
                        </tr>
                        <tr>
                          <td className="py-2.5 text-muted">Pesanan</td>
                          <td className="py-2.5 font-semibold">{cmp.current_valid_orders}</td>
                          <td className="py-2.5">{cmp.previous_valid_orders}</td>
                          <td className={`py-2.5 font-semibold ${ordersChange.className}`}>{ordersChange.text}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </Tile>
              );
            })()}

            {/* Row 5, cols 3-4: lowest-selling products */}
            <Tile
              title="Produk dengan Penjualan Terendah"
              action={<AlertTriangle className="h-4 w-4 text-[#D4A338]" />}
              className="sm:col-span-2"
            >
              <p className="-mt-2 mb-3 text-[11px] text-muted">
                20% penjualan terbawah pada periode{category ? ` dan kategori ${category}` : ''} terpilih, termasuk yang belum terjual
              </p>
              {summary.low_performing_products?.length ? (
                <div className="max-h-48 overflow-y-auto">
                  <table className="w-full text-xs sm:text-sm">
                    <thead className="sticky top-0 bg-card">
                      <tr className="border-b border-line text-left text-muted">
                        <th className="py-2 font-medium">Produk</th>
                        <th className="py-2 text-right font-medium">Porsi terjual</th>
                        <th className="py-2 text-right font-medium">Dilihat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.low_performing_products.map((item) => (
                        <tr key={item.product_id} className="border-b border-line last:border-b-0">
                          <td className="py-2.5 pr-2">{item.product_name}</td>
                          <td className="py-2.5 text-right">{item.quantity}</td>
                          <td className="py-2.5 text-right">{item.view_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-muted">Belum ada pesanan pada periode ini.</p>
              )}
            </Tile>
          </div>
        )}
        {/* Store appearance: seller edits their storefront banner tagline here */}
        {seller?.store && (
          <StoreAppearanceSettings
            store={seller.store}
            onSave={({ tagline }) => apiClient.patch('/stores/me', { tagline })}
          />
        )}
      </main>

      <PromotionGeneratorModal isOpen={promoModalOpen} onClose={() => setPromoModalOpen(false)} products={products} />
    </div>
  );
}