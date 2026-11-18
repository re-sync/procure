import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  TrendingUp,
  ShoppingBag,
  Clock,
  Layers,
  Award,
  Calendar,
  Check,
  Copy,
  RefreshCw,
  Loader2,
  ArrowRight,
  Info,
  Flame,
  Brain,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

import SellerNavbar from '../../components/SellerNavbar.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import apiClient from '../../api/client.js';
import {
  DAYS_OF_WEEK,
  TIME_SLOTS,
  TIME_SLOT_DESCRIPTIONS,
  formatPercentage,
  buildHeatmapMatrix,
  findPeakSlot,
  getHeatmapCellColor,
  generateBundlePromoDraft,
} from '../../utils/analyticsDeepDive.js';

export default function AnalyticsDeepDivePage() {
  const { seller } = useAuth();
  const storeName = seller?.store?.name || 'Toko Anda';

  const [deepDiveData, setDeepDiveData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copiedIndex, setCopiedIndex] = useState(null);

  const fetchDeepDiveData = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.get('/analytics/seller/deep-dive');
      setDeepDiveData(response.data);
    } catch (err) {
      console.error('Gagal memuat data deep-dive:', err);
      setError('Gagal memuat analitik Data Science toko. Pastikan Anda sudah login.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeepDiveData();
  }, []);

  const handleCopyBundle = (item, index) => {
    const text = generateBundlePromoDraft(item, 10, storeName);
    navigator.clipboard?.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => {
      setCopiedIndex(null);
    }, 2500);
  };

  // Persiapan data Heatmap
  const heatmapCells = deepDiveData?.heatmap || [];
  const heatmapMatrix = buildHeatmapMatrix(heatmapCells);
  const maxOrderCount = Math.max(...heatmapCells.map((c) => c.order_count), 0);
  const peakSlot = findPeakSlot(heatmapCells);

  // Persiapan data Recharts untuk perbandingan model
  const recommendationMetrics = deepDiveData?.recommendation_metrics || [];
  const chartData = recommendationMetrics.map((m) => ({
    name: m.model_name.replace('Baseline ', '').replace('Collaborative ', '').replace('Item-Based ', ''),
    fullName: m.model_name,
    'Precision@2 (%)': Number((m.precision_at_2 * 100).toFixed(1)),
    'Precision@4 (%)': Number((m.precision_at_4 * 100).toFixed(1)),
    'Hit Rate (%)': Number((m.hit_rate * 100).toFixed(1)),
  }));

  // Cari model terbaik berdasarkan Hit Rate atau Precision
  const bestModel = recommendationMetrics.reduce(
    (max, cur) => (cur.hit_rate > (max?.hit_rate || 0) ? cur : max),
    recommendationMetrics[0] || null
  );

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <SellerNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Header & Judul */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-indigo-900 via-indigo-800 to-purple-900 rounded-2xl p-6 md:p-8 text-white shadow-lg">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 bg-indigo-500/30 text-indigo-200 text-xs font-semibold px-3 py-1 rounded-full border border-indigo-400/20">
              <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
              <span>Analitik Kecerdasan Buatan (Data Science)</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              Eksplorasi Analitik Data Science
            </h1>
            <p className="text-indigo-200 text-sm md:text-base max-w-2xl">
              Wawasan cerdas dari AI, analisis keranjang belanja (*Market Basket*), dan pemetaan jam sibuk untuk meningkatkan omzet penjualan {storeName}.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={fetchDeepDiveData}
              disabled={loading}
              className="inline-flex items-center space-x-2 bg-white/10 hover:bg-white/20 active:bg-white/30 text-white text-sm font-medium px-4 py-2.5 rounded-xl border border-white/20 backdrop-blur-sm transition"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Segarkan Data</span>
            </button>
            <Link
              to="/seller/dashboard"
              className="inline-flex items-center space-x-1 bg-white text-indigo-900 hover:bg-indigo-50 text-sm font-semibold px-4 py-2.5 rounded-xl shadow transition"
            >
              <span>Dashboard Toko</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Loading & Error States */}
        {loading && !deepDiveData && (
          <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-gray-200">
            <Loader2 className="w-10 h-10 text-indigo-600 animate-spin mb-4" />
            <p className="text-gray-600 font-medium">Memuat dan menganalisis pola transaksi AI...</p>
          </div>
        )}

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-center justify-between">
            <span>{error}</span>
            <button
              onClick={fetchDeepDiveData}
              className="font-medium underline hover:text-red-900"
            >
              Coba lagi
            </button>
          </div>
        )}

        {deepDiveData && (
          <div className="space-y-8">
            {/* Bagian 1: Evaluasi & Benchmark Model Rekomendasi */}
            <section className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <Brain className="w-5 h-5 text-indigo-600" />
                    <h2 className="text-lg md:text-xl font-bold text-gray-900">
                      Evaluasi Model Rekomendasi AI (Holdout Precision@K)
                    </h2>
                  </div>
                  <p className="text-xs md:text-sm text-gray-500">
                    Perbandingan performa prediksi item berikutnya pada pesanan tanpa kebocoran data (*no data leakage*).
                  </p>
                </div>

                <div className="inline-flex items-center space-x-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-3 py-1.5 rounded-lg">
                  <Award className="w-4 h-4 text-emerald-600" />
                  <span className="font-semibold">Model Terbaik: {bestModel?.model_name || 'Cosine Similarity'}</span>
                </div>
              </div>

              {/* Grid Kartu Model */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {recommendationMetrics.map((model) => {
                  const isTop = model.model_name === bestModel?.model_name;
                  return (
                    <div
                      key={model.model_name}
                      className={`relative rounded-xl p-5 border transition ${
                        isTop
                          ? 'border-indigo-500 bg-gradient-to-br from-indigo-50/60 to-purple-50/40 ring-2 ring-indigo-500/20'
                          : 'border-gray-200 bg-white hover:border-gray-300'
                      }`}
                    >
                      {isTop && (
                        <div className="absolute top-3 right-3 flex items-center space-x-1 bg-indigo-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
                          <Award className="w-3 h-3 text-yellow-300" />
                          <span>MODEL TERBAIK</span>
                        </div>
                      )}

                      <h3 className="text-sm font-bold text-gray-900 mb-3 pr-20">
                        {model.model_name}
                      </h3>

                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gray-100">
                        <div className="space-y-0.5">
                          <p className="text-[11px] text-gray-500 font-medium">Precision@2</p>
                          <p className="text-base font-extrabold text-gray-900">
                            {formatPercentage(model.precision_at_2)}
                          </p>
                        </div>
                        <div className="space-y-0.5">
                          <p className="text-[11px] text-gray-500 font-medium">Precision@4</p>
                          <p className="text-base font-extrabold text-gray-900">
                            {formatPercentage(model.precision_at_4)}
                          </p>
                        </div>
                        <div className="space-y-0.5">
                          <p className="text-[11px] text-gray-500 font-medium">Hit Rate</p>
                          <p className={`text-base font-extrabold ${isTop ? 'text-indigo-600' : 'text-gray-900'}`}>
                            {formatPercentage(model.hit_rate)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 text-xs text-gray-500">
                        {model.model_name.includes('Cosine') && (
                          <span className="text-indigo-700 font-medium">
                            ✨ Personalisasi berbasis profil rasa, bahan, dan riwayat interaksi.
                          </span>
                        )}
                        {model.model_name.includes('SVD') && (
                          <span>Dekomposisi matriks kolaboratif preferensi laten pelanggan.</span>
                        )}
                        {model.model_name.includes('Popularitas') && (
                          <span>Rekomendasi umum berdasarkan total frekuensi menu terlaris.</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Chart Visualisasi Recharts */}
              {chartData.length > 0 && (
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-5">
                  <h4 className="text-sm font-bold text-gray-800 mb-4">
                    Grafik Perbandingan Metrik Evaluasi Model AI
                  </h4>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                        <XAxis dataKey="name" tick={{ fill: '#4B5563', fontSize: 12 }} />
                        <YAxis unit="%" tick={{ fill: '#4B5563', fontSize: 12 }} />
                        <Tooltip
                          formatter={(value) => [`${value}%`]}
                          contentStyle={{
                            backgroundColor: '#FFFFFF',
                            borderColor: '#E5E7EB',
                            borderRadius: '0.75rem',
                            boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                        <Bar dataKey="Precision@2 (%)" fill="#818CF8" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Precision@4 (%)" fill="#6366F1" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Hit Rate (%)" fill="#4338CA" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </section>

            {/* Bagian 2: Heatmap Pola Waktu Transaksi (Hari x Jam) */}
            <section className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <Calendar className="w-5 h-5 text-indigo-600" />
                    <h2 className="text-lg md:text-xl font-bold text-gray-900">
                      Heatmap Aktivitas Transaksi (Pola Hari x Jam)
                    </h2>
                  </div>
                  <p className="text-xs md:text-sm text-gray-500">
                    Distribusi intensitas pesanan masuk berdasarkan hari dalam seminggu dan blok waktu operasional.
                  </p>
                </div>

                {peakSlot && peakSlot.order_count > 0 && (
                  <div className="inline-flex items-center space-x-1.5 bg-amber-50 border border-amber-200 text-amber-800 text-xs px-3 py-1.5 rounded-lg">
                    <Flame className="w-4 h-4 text-amber-600" />
                    <span>
                      Puncak Transaksi: <strong>{peakSlot.day_of_week} ({peakSlot.time_slot})</strong> - {peakSlot.order_count} pesanan
                    </span>
                  </div>
                )}
              </div>

              {/* Matriks Tabel Heatmap */}
              <div className="overflow-x-auto">
                <table className="w-full text-center border-collapse">
                  <thead>
                    <tr>
                      <th className="p-3 text-left text-xs font-semibold text-gray-500 bg-gray-50 rounded-tl-xl border-b border-gray-200 min-w-[100px]">
                        Hari / Blok Waktu
                      </th>
                      {TIME_SLOTS.map((slot) => (
                        <th
                          key={slot}
                          className="p-3 text-xs font-semibold text-gray-700 bg-gray-50 border-b border-gray-200 min-w-[110px]"
                        >
                          <div className="font-bold">{slot}</div>
                          <div className="text-[10px] text-gray-400 font-normal">
                            {TIME_SLOT_DESCRIPTIONS[slot]}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {DAYS_OF_WEEK.map((day, dayIdx) => (
                      <tr key={day} className="border-b border-gray-100 last:border-b-0">
                        <td className="p-3 text-left font-semibold text-xs text-gray-800 bg-gray-50/50">
                          {day}
                        </td>
                        {TIME_SLOTS.map((slot) => {
                          const count = heatmapMatrix[day]?.[slot] || 0;
                          const colorClass = getHeatmapCellColor(count, maxOrderCount);
                          return (
                            <td key={slot} className="p-2">
                              <div
                                title={`${day} ${slot}: ${count} pesanan`}
                                className={`py-3 px-2 rounded-lg border text-xs transition duration-150 flex flex-col items-center justify-center ${colorClass}`}
                              >
                                <span className="text-sm font-bold">{count}</span>
                                <span className="text-[10px] opacity-80">order</span>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Legenda Intensitas */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-gray-100 text-xs text-gray-500">
                <div className="flex items-center space-x-2">
                  <span className="font-medium">Intensitas Pesanan:</span>
                  <div className="flex items-center space-x-1.5">
                    <span className="px-2 py-0.5 bg-gray-50 border border-gray-200 text-gray-400 rounded text-[10px]">0</span>
                    <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-100 text-indigo-700 rounded text-[10px]">Rendah</span>
                    <span className="px-2 py-0.5 bg-indigo-200 border border-indigo-300 text-indigo-900 rounded text-[10px]">Sedang</span>
                    <span className="px-2 py-0.5 bg-indigo-400 border border-indigo-500 text-white rounded text-[10px]">Tinggi</span>
                    <span className="px-2 py-0.5 bg-indigo-600 border border-indigo-700 text-white font-bold rounded text-[10px]">Puncak</span>
                  </div>
                </div>

                <div className="flex items-center space-x-1 text-gray-400 text-[11px]">
                  <Info className="w-3.5 h-3.5" />
                  <span>Dihitung otomatis dari seluruh pesanan valid toko Anda.</span>
                </div>
              </div>
            </section>

            {/* Bagian 3: Market Basket Analysis & Rekomendasi Bundling */}
            <section className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 shadow-sm space-y-6">
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <ShoppingBag className="w-5 h-5 text-indigo-600" />
                  <h2 className="text-lg md:text-xl font-bold text-gray-900">
                    Analisis Keranjang Belanja (*Market Basket Co-occurrence*)
                  </h2>
                </div>
                <p className="text-xs md:text-sm text-gray-500">
                  Pasangan menu yang paling sering dipesan bersamaan dalam satu transaksi. Manfaatkan untuk paket bundling dan promo hemat.
                </p>
              </div>

              {deepDiveData.basket_cooccurrence.length === 0 ? (
                <div className="text-center py-12 px-4 border border-dashed border-gray-200 rounded-xl bg-gray-50">
                  <ShoppingBag className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                  <p className="text-gray-700 font-semibold text-sm">Belum ada pola pembelian multi-item</p>
                  <p className="text-gray-500 text-xs max-w-md mx-auto mt-1">
                    Saat pelanggan mulai memesan lebih dari satu menu dalam satu transaksi, pasangan menu favorit akan muncul di sini bersama saran paket hemat.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
                        <th className="py-3 px-4 rounded-l-lg">Pasangan Produk</th>
                        <th className="py-3 px-4 text-center">Frekuensi Bersama</th>
                        <th className="py-3 px-4">Rekomendasi Bundling UMKM</th>
                        <th className="py-3 px-4 text-right rounded-r-lg">Aksi Promo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-sm">
                      {deepDiveData.basket_cooccurrence.map((item, idx) => (
                        <tr key={`${item.product_a_id}-${item.product_b_id}`} className="hover:bg-indigo-50/30 transition">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-gray-900 flex items-center space-x-1.5">
                              <span>{item.product_a_name}</span>
                              <span className="text-indigo-600 font-bold">+</span>
                              <span>{item.product_b_name}</span>
                            </div>
                            <span className="text-[11px] text-gray-400">Co-purchased pair #{idx + 1}</span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                              {item.pair_count}x dipesan
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-gray-700 text-xs">
                            <div className="bg-amber-50/60 border border-amber-200/80 rounded-lg p-2 text-amber-900">
                              {item.bundle_suggestion}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              onClick={() => handleCopyBundle(item, idx)}
                              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-lg text-xs font-medium transition shadow-sm"
                            >
                              {copiedIndex === idx ? (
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
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
