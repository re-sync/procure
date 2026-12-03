import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  ShoppingBag,
  Calendar,
  Check,
  Copy,
  RefreshCw,
  Loader2,
  ArrowRight,
  Info,
  Flame,
} from 'lucide-react';
import SellerNavbar from '../../components/organisms/SellerNavbar.jsx';
import AlertBanner from '../../components/atoms/AlertBanner.jsx';
import Badge from '../../components/atoms/Badge.jsx';
import Button from '../../components/atoms/Button.jsx';
import EmptyState from '../../components/molecules/EmptyState.jsx';
import Pagination from '../../components/molecules/Pagination.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAnalyticsDeepDive } from '../../hooks/useAnalyticsDeepDive.js';
import {
  DAYS_OF_WEEK,
  TIME_SLOTS,
  TIME_SLOT_DESCRIPTIONS,
  getHeatmapCellColor,
} from '../../utils/analyticsDeepDive.js';

export default function AnalyticsDeepDivePage() {
  const { seller } = useAuth();
  const storeName = seller?.store?.name || 'Toko Anda';

  const {
    deepDiveData,
    days,
    setDays,
    loading,
    error,
    copiedKey,
    basketPage,
    totalBasketPages,
    paginatedBaskets,
    setBasketPage,
    heatmapMatrix,
    maxOrderCount,
    busyTime,
    fetchDeepDiveData,
    handleCopyBundle,
  } = useAnalyticsDeepDive(storeName);

  const topPair = deepDiveData?.basket_cooccurrence?.[0] || null;

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <SellerNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="bg-stone-900 rounded-lg p-5 sm:p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Analisis Penjualan {storeName}
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 max-w-2xl leading-relaxed">
              Ringkasan waktu tersibuk, pasangan menu favorit untuk promo paket, dan performa saran
              menu di etalase Anda.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter periode analisis"
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className="min-h-[44px] sm:min-h-0 bg-stone-800 text-white border border-stone-700 text-xs sm:text-sm font-medium px-3 py-2 rounded focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
            >
              <option value="">Semua Waktu</option>
              <option value="7">7 Hari Terakhir</option>
              <option value="30">30 Hari Terakhir</option>
              <option value="90">90 Hari Terakhir</option>
            </select>

            <button
              type="button"
              onClick={() => fetchDeepDiveData(days)}
              disabled={loading}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center space-x-1.5 bg-stone-800 hover:bg-stone-700 text-white text-xs sm:text-sm font-medium px-3 py-2 rounded border border-stone-700 transition cursor-pointer tap-press-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
            <Link
              to="/seller/dashboard"
              className="min-h-[44px] sm:min-h-0 inline-flex items-center space-x-1 bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold px-3 py-2 rounded transition tap-press-sm"
            >
              <span>Ringkasan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {loading && !deepDiveData && (
          <div className="flex flex-col items-center justify-center py-16 bg-white rounded-lg border border-stone-200">
            <Loader2 className="w-6 h-6 text-stone-500 animate-spin mb-2" />
            <p className="text-xs text-stone-500">Menyiapkan insight penjualan...</p>
          </div>
        )}

        <AlertBanner variant="error">{error}</AlertBanner>

        {deepDiveData && (
          <div className="space-y-6">
            {/* 1. Insight Bahasa Awam (Langsung Bisa Dipakai) */}
            <section aria-label="Ringkasan insight penjualan" className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-lg border border-stone-200 p-4 sm:p-5 space-y-2">
                <div className="flex items-center space-x-2 text-amber-800">
                  <Flame className="w-4 h-4 shrink-0" />
                  <h2 className="text-xs font-bold uppercase tracking-wide">Waktu Paling Ramai</h2>
                </div>
                {busyTime && busyTime.topSlots.length === 1 ? (
                  <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
                    Blok{' '}
                    <strong className="text-stone-900">{busyTime.topSlots[0]}</strong> (
                    {TIME_SLOT_DESCRIPTIONS[busyTime.topSlots[0]]} WIB) paling ramai:{' '}
                    <strong className="text-stone-900">
                      {busyTime.slotCount} dari {busyTime.total} pesanan valid ({busyTime.percent}%)
                    </strong>
                    .{busyTime.topDay ? ` Hari teramai: ${busyTime.topDay}.` : ''} Siapkan stok
                    ekstra sebelum blok ini.
                  </p>
                ) : busyTime ? (
                  <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                    Blok{' '}
                    <strong className="text-stone-900">{busyTime.topSlots.join(' dan ')}</strong> sama
                    ramainya: masing-masing {busyTime.slotCount} dari {busyTime.total} pesanan valid (
                    {busyTime.percent}%). Siapkan stok ekstra sebelum blok-blok ini.
                  </p>
                ) : (
                  <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                    Belum ada pola jam ramai. Insight akan muncul otomatis setelah ada pesanan masuk.
                  </p>
                )}
              </div>

              <div className="bg-white rounded-lg border border-stone-200 p-4 sm:p-5 space-y-2">
                <div className="flex items-center space-x-2 text-emerald-800">
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <h2 className="text-xs font-bold uppercase tracking-wide">Peluang Paket Combo</h2>
                </div>
                {topPair && topPair.meets_combo_threshold ? (
                  <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
                    <strong className="text-stone-900">
                      {topPair.product_a_name} + {topPair.product_b_name}
                    </strong>{' '}
                    paling sering dipesan bersamaan (
                    <strong className="text-stone-900">{topPair.pair_count}x</strong>). Cocok
                    dijadikan paket promo hemat di WhatsApp.
                  </p>
                ) : topPair ? (
                  <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                    Belum ada pasangan menu yang cukup kuat untuk paket combo (minimal dipesan
                    bersama 3x). Pasangan terbanyak saat ini:{' '}
                    <strong className="text-stone-900">
                      {topPair.product_a_name} + {topPair.product_b_name}
                    </strong>{' '}
                    ({topPair.pair_count}x).
                  </p>
                ) : (
                  <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                    Belum ada pasangan menu yang sering dibeli bersamaan dalam satu pesanan.
                  </p>
                )}
              </div>

              <div className="bg-white rounded-lg border border-stone-200 p-4 sm:p-5 space-y-2">
                <div className="flex items-center space-x-2 text-stone-800">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                  <h2 className="text-xs font-bold uppercase tracking-wide">Saran Menu AI di Etalase</h2>
                </div>
                {/* Sengaja tanpa angka: evaluasi offline tidak mengukur dampak saran ke pembelian */}
                <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
                  Etalase menampilkan saran menu pendamping untuk pembeli.
                </p>
              </div>
            </section>

            {/* 2. Menu yang Sering Dibeli Bersamaan */}
            <section className="bg-white rounded-lg border border-stone-200 p-4 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-stone-900">
                  Menu yang Sering Dibeli Bersamaan
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
                  Salin teks promosi paket combo untuk dibagikan ke status atau chat WhatsApp
                  pelanggan.
                </p>
              </div>

              {deepDiveData.basket_cooccurrence.length === 0 ? (
                <EmptyState
                  icon={<ShoppingBag className="w-6 h-6" />}
                  title="Belum ada pola pembelian multi-item"
                  description="Saat pelanggan memesan lebih dari satu menu dalam satu transaksi, pasangan menu favorit akan muncul di sini."
                />
              ) : (
                <>
                  <div className="md:hidden space-y-3">
                    {paginatedBaskets.map((item) => {
                      const pairKey = `${item.product_a_id}-${item.product_b_id}`;
                      return (
                        <div
                          key={pairKey}
                          className="border border-stone-200 rounded-lg p-3.5 space-y-2.5 bg-stone-50/50"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-sm text-stone-900">
                              {item.product_a_name} + {item.product_b_name}
                            </p>
                            <Badge variant="amber">{item.pair_count}x</Badge>
                          </div>
                          <p className="text-xs text-stone-700 bg-white border border-stone-200 rounded p-2.5">
                            {item.bundle_suggestion}
                          </p>
                          {/* Tombol promo hanya untuk pasangan yang dipesan bersama minimal 3x */}
                          {item.meets_combo_threshold && (
                            <Button
                              variant="primary"
                              onClick={() => handleCopyBundle(item, pairKey)}
                              className="w-full min-h-[44px]"
                            >
                              {copiedKey === pairKey ? (
                                <>
                                  <Check className="w-4 h-4" />
                                  <span>Teks Promo Tersalin!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-4 h-4" />
                                  <span>Salin Promo WA</span>
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div
                    tabIndex={0}
                    role="region"
                    aria-label="Pasangan menu yang sering dibeli bersamaan"
                    className="hidden md:block overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                  >
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600">
                          <th className="py-3 px-4">Pasangan Menu</th>
                          <th className="py-3 px-4 text-center">Dibeli Bersama</th>
                          <th className="py-3 px-4">Saran Paket Promo</th>
                          <th className="py-3 px-4 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 text-sm">
                        {paginatedBaskets.map((item) => {
                          const pairKey = `${item.product_a_id}-${item.product_b_id}`;
                          return (
                            <tr key={pairKey} className="hover:bg-stone-50 transition">
                              <td className="py-3.5 px-4 font-semibold text-stone-900">
                                {item.product_a_name}{' '}
                                <span className="text-amber-700 font-bold">+</span>{' '}
                                {item.product_b_name}
                              </td>
                              <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                <Badge variant="amber">{item.pair_count}x dipesan</Badge>
                              </td>
                              <td className="py-3.5 px-4 text-stone-700 text-xs">
                                {item.bundle_suggestion}
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                {/* Tombol promo hanya untuk pasangan yang dipesan bersama minimal 3x */}
                                {item.meets_combo_threshold ? (
                                  <Button
                                    variant="primary"
                                    onClick={() => handleCopyBundle(item, pairKey)}
                                    className="px-3 py-1.5 text-xs whitespace-nowrap"
                                  >
                                    {copiedKey === pairKey ? (
                                      <>
                                        <Check className="w-3.5 h-3.5" />
                                        <span>Tersalin!</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3.5 h-3.5" />
                                        <span>Salin Promo WA</span>
                                      </>
                                    )}
                                  </Button>
                                ) : (
                                  <span className="text-xs text-stone-500">Belum cukup data</span>
                                )}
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
            </section>

            {/* 3. Jadwal Ramai Pesanan Mingguan */}
            <section className="bg-white rounded-lg border border-stone-200 p-4 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center space-x-2">
                    <Calendar className="w-4 h-4 text-amber-700" />
                    <h2 className="text-base sm:text-lg font-bold text-stone-900">
                      Jadwal Ramai Pesanan Mingguan
                    </h2>
                  </div>
                  <p className="text-xs sm:text-sm text-stone-600">
                    Warna lebih pekat menandakan jam dan hari dengan pesanan paling banyak. Jam dalam
                    WIB.
                  </p>
                </div>
              </div>

              <div
                tabIndex={0}
                role="region"
                aria-label="Heatmap jadwal ramai pesanan"
                className="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
              >
                <table className="w-full text-center border-collapse">
                  <thead>
                    <tr>
                      <th className="p-2.5 text-left text-xs font-semibold text-stone-600 bg-stone-50 border-b border-stone-200 min-w-[96px]">
                        Hari / Waktu
                      </th>
                      {TIME_SLOTS.map((slot) => (
                        <th
                          key={slot}
                          className="p-2.5 text-xs font-semibold text-stone-700 bg-stone-50 border-b border-stone-200 min-w-[96px]"
                        >
                          <div className="font-bold">{slot}</div>
                          <div className="text-[10px] text-stone-500 font-normal">
                            {TIME_SLOT_DESCRIPTIONS[slot]}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {DAYS_OF_WEEK.map((day) => (
                      <tr key={day} className="border-b border-stone-100 last:border-b-0">
                        <td className="p-2.5 text-left font-semibold text-xs text-stone-800 bg-stone-50/50">
                          {day}
                        </td>
                        {TIME_SLOTS.map((slot) => {
                          const count = heatmapMatrix[day]?.[slot] || 0;
                          const colorClass = getHeatmapCellColor(count, maxOrderCount);
                          return (
                            <td key={slot} className="p-1.5">
                              <div
                                title={`${day} ${slot}: ${count} pesanan`}
                                className={`py-2.5 px-2 rounded-lg border text-xs transition duration-150 flex flex-col items-center justify-center ${colorClass}`}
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

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100 text-xs text-stone-500">
                <div className="flex items-center flex-wrap gap-1.5">
                  <span className="font-medium">Kepadatan:</span>
                  <span className="px-2 py-0.5 bg-gray-50 border border-gray-200 text-gray-500 rounded text-[10px]">
                    0
                  </span>
                  <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-100 text-indigo-700 rounded text-[10px]">
                    Sepi
                  </span>
                  <span className="px-2 py-0.5 bg-indigo-200 border border-indigo-300 text-indigo-900 rounded text-[10px]">
                    Sedang
                  </span>
                  <span className="px-2 py-0.5 bg-indigo-400 border border-indigo-500 text-white rounded text-[10px]">
                    Ramai
                  </span>
                  <span className="px-2 py-0.5 bg-indigo-600 border border-indigo-700 text-white font-bold rounded text-[10px]">
                    Puncak
                  </span>
                </div>

                <div className="flex items-center space-x-1 text-stone-500 text-[11px]">
                  <Info className="w-3.5 h-3.5" />
                  <span>Dihitung otomatis dari pesanan valid toko Anda.</span>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
