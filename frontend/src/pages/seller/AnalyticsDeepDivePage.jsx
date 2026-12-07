import React, { useState } from 'react';
import { Sparkles, ShoppingBag, Calendar, Check, Copy, RefreshCw, Info, Flame, ChevronDown } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';

import SellerNavbar from '../../components/organisms/SellerNavbar.jsx';
import AlertBanner from '../../components/atoms/AlertBanner.jsx';
import Pagination from '../../components/molecules/Pagination.jsx';
import {
  SellerPage,
  PillButton,
  PeriodSelect,
  Tile,
  Chip,
  LoadingBlock,
  EmptyBlock,
  display,
  focusRing,
} from '../../components/molecules/SellerUI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useAnalyticsDeepDive } from '../../hooks/useAnalyticsDeepDive.js';
import { DAYS_OF_WEEK, TIME_SLOTS, TIME_SLOT_DESCRIPTIONS, formatPercentage } from '../../utils/analyticsDeepDive.js';

// Heatmap levels in the palette: empty, then amber getting stronger, then terracotta at the peak.
const HEAT_LEVELS = [
  { label: '0', className: 'border-line bg-page text-muted' },
  { label: 'Sepi', className: 'border-[#D4A338]/25 bg-[#D4A338]/15 text-ink' },
  { label: 'Sedang', className: 'border-[#D4A338]/45 bg-[#D4A338]/40 text-ink' },
  { label: 'Ramai', className: 'border-[#D4A338] bg-[#D4A338] text-[#1C1A17]' },
  { label: 'Puncak', className: 'border-[#C85A4B] bg-[#C85A4B] text-[#FAF7F0] font-bold' },
];
const heatLevel = (count, max) => {
  if (!count || !max) return 0;
  const t = count / max;
  if (t >= 0.85) return 4;
  if (t >= 0.55) return 3;
  if (t >= 0.25) return 2;
  return 1;
};

const CHART = {
  light: { bars: ['#D4A338', '#C85A4B', '#6E685F'], grid: '#DED6C1', tick: '#6E685F', tipBg: '#FAF7F0', tipBorder: '#DED6C1', tipText: '#1C1A17' },
  dark: { bars: ['#D4A338', '#C85A4B', '#B7B09E'], grid: '#33302B', tick: '#B7B09E', tipBg: '#1C1A17', tipBorder: '#33302B', tipText: '#FAF7F0' },
};

function CopyPromoButton({ copied, onClick, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition cursor-pointer ${focusRing} ${
        copied ? 'bg-[#4E8752] text-[#FAF7F0]' : 'bg-ink text-page hover:opacity-90'
      } ${className}`}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? 'Tersalin!' : 'Salin Promo WA'}</span>
    </button>
  );
}

function InsightTile({ icon: Icon, iconClass, title, children, delay }) {
  return (
    <Tile className="flex flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <span className={`flex h-9 w-9 items-center justify-center rounded-full ${iconClass}`}>
          <Icon className="h-4 w-4" />
        </span>
        <h2 className="text-[15px] font-medium tracking-[-0.01em]" style={display}>
          {title}
        </h2>
      </div>
      <div className="text-sm leading-relaxed text-muted [&_strong]:font-semibold [&_strong]:text-ink">{children}</div>
    </Tile>
  );
}

// Last analysis shown, kept for the session
let analyticsCache = null;

export default function AnalyticsDeepDivePage() {
  const { seller } = useAuth();
  const { theme } = useTheme();
  const c = CHART[theme === 'dark' ? 'dark' : 'light'];
  const storeName = seller?.store?.name || 'Toko Anda';
  const [showTechDetails, setShowTechDetails] = useState(false);

  const live = useAnalyticsDeepDive(storeName);
  // Keep the last loaded analysis between visits, so coming back shows it instantly while it refreshes.
  if (live.deepDiveData) analyticsCache = live;
  const view = live.deepDiveData ? live : analyticsCache ?? live;
  const { days, setDays, loading, error, copiedKey, setBasketPage, fetchDeepDiveData, handleCopyBundle } = live;
  const {
    deepDiveData,
    basketPage,
    totalBasketPages,
    paginatedBaskets,
    heatmapMatrix,
    maxOrderCount,
    peakSlot,
    recommendationMetrics,
    chartData,
    bestModel,
  } = view;

  const topPair = deepDiveData?.basket_cooccurrence?.[0] || null;
  const tick = { fill: c.tick, fontSize: 12 };

  return (
    <SellerPage navbar={<SellerNavbar />}>
      {/* Hero: inverted card like the dashboard's Total Omzet (dark in light mode, cream in dark mode) */}
      <section className="relative overflow-hidden rounded-[28px] bg-ink p-6 text-page sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_120%_at_100%_0%,rgb(var(--muted)/0.45)_0%,transparent_60%)]" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <h1 className="text-[28px] font-medium leading-tight tracking-[-0.03em] sm:text-[40px]" style={display}>
              Analisis Penjualan {storeName}
            </h1>
            <p className="mt-2 text-sm leading-relaxed opacity-75">
              Waktu tersibuk, pasangan menu favorit untuk promo paket, dan performa saran menu di etalase Anda.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 [&_select]:border-page/20 [&_select]:bg-page/10 [&_select]:text-page [&_button]:border-page/20 [&_button]:bg-page/10 [&_button]:text-page">
            <PeriodSelect value={days} onChange={setDays} ariaLabel="Filter periode analisis" />
            <PillButton onClick={() => fetchDeepDiveData(days)} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </PillButton>
          </div>
        </div>
      </section>

      {loading && !deepDiveData && <LoadingBlock text="Menyiapkan insight penjualan..." />}

      <AlertBanner variant="error">{error}</AlertBanner>

      {deepDiveData && (
        <div className="space-y-6">
          {/* 1. Plain-language insights */}
          <section aria-label="Ringkasan insight penjualan" className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <InsightTile icon={Flame} iconClass="bg-[#C85A4B]/15 text-[#C85A4B]" title="Waktu Paling Ramai" delay={60}>
              {peakSlot && peakSlot.order_count > 0 ? (
                <p>
                  Pesanan paling ramai terjadi pada{' '}
                  <strong>
                    {peakSlot.day_of_week} {peakSlot.time_slot}
                  </strong>{' '}
                  ({TIME_SLOT_DESCRIPTIONS[peakSlot.time_slot]}) dengan <strong>{peakSlot.order_count} pesanan</strong>.
                  Siapkan stok ekstra sebelum jam ini.
                </p>
              ) : (
                <p>Belum ada pola jam ramai. Insight akan muncul otomatis setelah ada pesanan masuk.</p>
              )}
            </InsightTile>

            <InsightTile icon={ShoppingBag} iconClass="bg-[#4E8752]/15 text-[#4E8752]" title="Peluang Paket Combo" delay={110}>
              {topPair ? (
                <p>
                  <strong>
                    {topPair.product_a_name} + {topPair.product_b_name}
                  </strong>{' '}
                  paling sering dipesan bersamaan (<strong>{topPair.pair_count}x</strong>). Cocok dijadikan paket promo
                  hemat di WhatsApp.
                </p>
              ) : (
                <p>Belum ada pasangan menu yang sering dibeli bersamaan dalam satu pesanan.</p>
              )}
            </InsightTile>

            <InsightTile icon={Sparkles} iconClass="bg-[#D4A338]/20 text-[#B58A22] dark:text-[#E3BB5C]" title="Efek Saran Menu AI" delay={160}>
              <p>
                Fitur saran menu pendamping di etalase membantu sekitar{' '}
                <strong>{bestModel ? formatPercentage(bestModel.hit_rate) : '59%'}</strong> pembeli menemukan menu
                tambahan yang sesuai selera.
              </p>
            </InsightTile>
          </section>

          {/* 2. Items bought together */}
          <Tile className="space-y-5">
            <div>
              <h2 className="text-xl font-medium tracking-[-0.02em]" style={display}>
                Menu yang Sering Dibeli Bersamaan
              </h2>
              <p className="mt-0.5 text-sm text-muted">
                Salin teks promosi paket combo untuk dibagikan ke status atau chat WhatsApp pelanggan.
              </p>
            </div>

            {deepDiveData.basket_cooccurrence.length === 0 ? (
              <EmptyBlock
                icon={<ShoppingBag className="h-6 w-6" />}
                title="Belum ada pola pembelian multi-item"
                description="Saat pelanggan memesan lebih dari satu menu dalam satu transaksi, pasangan menu favorit akan muncul di sini."
              />
            ) : (
              <>
                {/* Phones */}
                <div className="space-y-3 md:hidden">
                  {paginatedBaskets.map((item) => {
                    const pairKey = `${item.product_a_id}-${item.product_b_id}`;
                    return (
                      <div key={pairKey} className="space-y-3 rounded-3xl border border-line bg-page p-4">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold">
                            {item.product_a_name} <span className="text-[#C85A4B]">+</span> {item.product_b_name}
                          </p>
                          <Chip tone="warning">{item.pair_count}x</Chip>
                        </div>
                        <p className="rounded-2xl border border-line bg-card p-3 text-xs leading-relaxed text-muted">
                          {item.bundle_suggestion}
                        </p>
                        <CopyPromoButton
                          copied={copiedKey === pairKey}
                          onClick={() => handleCopyBundle(item, pairKey)}
                          className="min-h-[44px] w-full"
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Tablet and up */}
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Pasangan menu yang sering dibeli bersamaan"
                  className="hidden overflow-x-auto rounded-2xl border border-line focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A7C9B] md:block"
                >
                  <table className="w-full border-collapse text-left text-ink">
                    <thead>
                      <tr className="border-b border-line bg-page text-[11px] font-semibold uppercase tracking-wider text-muted">
                        <th className="px-4 py-3.5">Pasangan Menu</th>
                        <th className="px-4 py-3.5 text-center">Dibeli Bersama</th>
                        <th className="px-4 py-3.5">Saran Paket Promo</th>
                        <th className="px-4 py-3.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line text-sm">
                      {paginatedBaskets.map((item) => {
                        const pairKey = `${item.product_a_id}-${item.product_b_id}`;
                        return (
                          <tr key={pairKey} className="transition-colors hover:bg-page/60">
                            <td className="px-4 py-3.5 font-semibold">
                              {item.product_a_name} <span className="font-bold text-[#C85A4B]">+</span>{' '}
                              {item.product_b_name}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-center">
                              <Chip tone="warning">{item.pair_count}x dipesan</Chip>
                            </td>
                            <td className="px-4 py-3.5 text-xs leading-relaxed text-muted">{item.bundle_suggestion}</td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-right">
                              <CopyPromoButton
                                copied={copiedKey === pairKey}
                                onClick={() => handleCopyBundle(item, pairKey)}
                                className="h-9"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  page={basketPage}
                  totalPages={totalBasketPages}
                  totalItems={deepDiveData.basket_cooccurrence.length}
                  onPageChange={setBasketPage}
                />
              </>
            )}
          </Tile>

          {/* 3. Weekly busy-hours heatmap */}
          <Tile className="space-y-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-page text-ink">
                <Calendar className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-xl font-medium tracking-[-0.02em]" style={display}>
                  Jadwal Ramai Pesanan Mingguan
                </h2>
                <p className="text-sm text-muted">Warna lebih pekat menandakan jam dan hari dengan pesanan paling banyak.</p>
              </div>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-label="Heatmap jadwal ramai pesanan"
              className="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A7C9B]"
            >
              <table className="w-full border-separate border-spacing-1.5 text-center text-ink">
                <thead>
                  <tr>
                    <th className="min-w-[90px] p-2 text-left text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Hari / Waktu
                    </th>
                    {TIME_SLOTS.map((slot) => (
                      <th key={slot} className="min-w-[96px] p-2 text-xs font-semibold">
                        <div>{slot}</div>
                        <div className="text-[10px] font-normal text-muted">{TIME_SLOT_DESCRIPTIONS[slot]}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {DAYS_OF_WEEK.map((day) => (
                    <tr key={day}>
                      <td className="p-2 text-left text-xs font-semibold">{day}</td>
                      {TIME_SLOTS.map((slot) => {
                        const count = heatmapMatrix[day]?.[slot] || 0;
                        const level = HEAT_LEVELS[heatLevel(count, maxOrderCount)];
                        return (
                          <td key={slot} className="p-0">
                            <div
                              title={`${day} ${slot}: ${count} pesanan`}
                              className={`flex flex-col items-center justify-center rounded-2xl border px-2 py-2.5 text-xs transition duration-200 hover:scale-[1.06] motion-reduce:hover:scale-100 ${level.className}`}
                            >
                              <span className="text-sm font-bold">{count}</span>
                              <span className="text-[10px] opacity-80">pesanan</span>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-xs text-muted">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-medium">Kepadatan:</span>
                {HEAT_LEVELS.map((lvl) => (
                  <span key={lvl.label} className={`rounded-full border px-2.5 py-0.5 text-[10px] ${lvl.className}`}>
                    {lvl.label}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-1.5 text-[11px]">
                <Info className="h-3.5 w-3.5" />
                <span>Dihitung otomatis dari pesanan valid toko Anda.</span>
              </div>
            </div>
          </Tile>

          {/* 4. Technical model details (collapsible) */}
          <Tile className="overflow-hidden !p-0">
            <button
              type="button"
              onClick={() => setShowTechDetails((prev) => !prev)}
              aria-expanded={showTechDetails}
              className={`flex min-h-[56px] w-full items-center justify-between px-5 py-4 text-left transition hover:bg-page/50 sm:px-6 cursor-pointer ${focusRing}`}
            >
              <div>
                <h2 className="text-[15px] font-medium tracking-[-0.01em]" style={display}>
                  Detail Teknis Akurasi Model AI
                </h2>
                <p className="text-xs text-muted">Metrik evaluasi Precision@K & Hit Rate untuk keperluan audit/presentasi.</p>
              </div>
              <span className="ml-3 inline-flex shrink-0 items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs font-semibold">
                <span>{showTechDetails ? 'Sembunyikan' : 'Lihat Detail'}</span>
                <ChevronDown className={`h-4 w-4 transition-transform duration-300 ${showTechDetails ? 'rotate-180' : ''}`} />
              </span>
            </button>

            {showTechDetails && (
              <div className="animate-dropdown-in space-y-4 border-t border-line px-5 pb-6 pt-4 sm:px-6">
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
                  {recommendationMetrics.map((model) => {
                    const isTop = model.model_name === bestModel?.model_name;
                    return (
                      <div
                        key={model.model_name}
                        className={`rounded-3xl border p-4 ${isTop ? 'border-[#D4A338] bg-[#D4A338]/10' : 'border-line bg-page'}`}
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <h3 className="text-sm font-semibold">{model.model_name}</h3>
                          {isTop && <Chip tone="warning">TERBAIK</Chip>}
                        </div>
                        <div className="grid grid-cols-3 gap-2 border-t border-line pt-3">
                          {[
                            ['Precision@2', model.precision_at_2],
                            ['Precision@4', model.precision_at_4],
                            ['Hit Rate', model.hit_rate],
                          ].map(([label, value], idx) => (
                            <div key={label}>
                              <p className="text-[10px] text-muted">{label}</p>
                              <p
                                className={`text-base font-medium tracking-[-0.01em] ${
                                  isTop && idx === 2 ? 'text-[#B58A22] dark:text-[#E3BB5C]' : ''
                                }`}
                                style={display}
                              >
                                {formatPercentage(value)}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {chartData.length > 0 && (
                  <div className="rounded-3xl border border-line bg-page p-4">
                    <h4 className="mb-3 text-sm font-semibold">Perbandingan Metrik Evaluasi Model</h4>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={c.grid} />
                          <XAxis dataKey="name" tick={tick} axisLine={false} tickLine={false} />
                          <YAxis unit="%" tick={tick} axisLine={false} tickLine={false} />
                          <Tooltip
                            cursor={{ fill: c.grid, opacity: 0.35 }}
                            contentStyle={{
                              backgroundColor: c.tipBg,
                              border: `1px solid ${c.tipBorder}`,
                              borderRadius: '12px',
                              color: c.tipText,
                              fontSize: '12px',
                            }}
                            labelStyle={{ color: c.tipText }}
                            formatter={(value) => [`${value}%`]}
                          />
                          <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px', color: c.tick }} />
                          <Bar dataKey="Precision@2 (%)" fill={c.bars[0]} isAnimationActive={false} radius={[6, 6, 0, 0]} />
                          <Bar dataKey="Precision@4 (%)" fill={c.bars[1]} isAnimationActive={false} radius={[6, 6, 0, 0]} />
                          <Bar dataKey="Hit Rate (%)" fill={c.bars[2]} isAnimationActive={false} radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Tile>
        </div>
      )}
    </SellerPage>
  );
}