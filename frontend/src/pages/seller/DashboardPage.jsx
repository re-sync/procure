import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  ShoppingBag,
  CheckCircle,
  AlertTriangle,
  Award,
  Sparkles,
  ExternalLink,
  Package,
  Clock,
  TrendingUp,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

import SellerNavbar from '../../components/SellerNavbar.jsx';
import PromotionGeneratorModal from '../../components/PromotionGeneratorModal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import apiClient from '../../api/client.js';
import { formatRupiah } from '../../utils/format.js';

export default function DashboardPage() {
  const { seller } = useAuth();
  const storeName = seller?.store?.name || 'Toko Anda';
  const storeSlug = seller?.store?.slug || '';

  const [summary, setSummary] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [promoModalOpen, setPromoModalOpen] = useState(false);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryRes, productsRes] = await Promise.all([
        apiClient.get('/analytics/seller/summary'),
        apiClient.get('/products').catch(() => ({ data: { items: [] } })),
      ]);
      setSummary(summaryRes.data);
      setProducts(productsRes.data?.items || []);
    } catch (err) {
      console.error('Gagal memuat analitik dashboard:', err);
      setError('Gagal memuat data analitik toko. Silakan periksa koneksi atau coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Format 7-day trend date label (e.g. "18/11")
  const formattedSalesTrend = (summary?.sales_trend_7d || []).map((item) => {
    const parts = item.date.split('-');
    const label = parts.length === 3 ? `${parts[2]}/${parts[1]}` : item.date;
    return {
      ...item,
      displayDate: label,
    };
  });

  // Format busy hours label (e.g. "14:00")
  const formattedBusyHours = (summary?.busy_hours_distribution || []).map((item) => ({
    ...item,
    displayHour: `${String(item.hour).padStart(2, '0')}:00`,
  }));

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SellerNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-8">
        {/* Header & Quick Action Buttons */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center space-x-3">
              <h1 className="text-2xl font-bold text-gray-900">Dashboard {storeName}</h1>
              {storeSlug && (
                <span className="text-xs bg-indigo-100 text-indigo-700 px-2.5 py-1 rounded-full font-medium">
                  /{storeSlug}
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500 mt-1">
              Pantau performa penjualan, tren pesanan, dan buat materi promosi dengan AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => fetchDashboardData()}
              disabled={loading}
              className="inline-flex items-center space-x-1.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 text-sm font-medium px-3.5 py-2 rounded-xl shadow-sm transition"
              title="Perbarui Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {storeSlug && (
              <Link
                to={`/${storeSlug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center space-x-1.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 text-sm font-medium px-3.5 py-2 rounded-xl shadow-sm transition"
              >
                <ExternalLink className="w-4 h-4 text-gray-500" />
                <span>Lihat Etalase Toko</span>
              </Link>
            )}

            <button
              onClick={() => setPromoModalOpen(true)}
              className="inline-flex items-center space-x-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-sm font-semibold px-4 py-2 rounded-xl shadow-sm transition"
            >
              <Sparkles className="w-4 h-4" />
              <span>Buat Promosi AI</span>
            </button>

            <Link
              to="/seller/orders"
              className="inline-flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-xl shadow-sm transition"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Kelola Pesanan</span>
            </Link>
          </div>
        </div>

        {/* Actionable Business Insight Card */}
        {summary?.actionable_insight && (
          <div className="bg-gradient-to-r from-indigo-50 via-purple-50 to-white border border-indigo-200/80 rounded-2xl p-5 shadow-sm flex items-start space-x-4">
            <div className="p-2.5 bg-indigo-600 text-white rounded-xl shadow-sm flex-shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Actionable Business Insight
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-100 text-indigo-800">
                  AI Powered
                </span>
              </div>
              <p className="text-sm font-medium text-gray-800 mt-1 leading-relaxed">
                {summary.actionable_insight}
              </p>
            </div>
          </div>
        )}

        {/* Loading / Error States */}
        {loading && !summary && (
          <div className="py-20 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-3" />
            <p className="text-sm text-gray-500">Memuat metrik analitik toko...</p>
          </div>
        )}

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
            {error}
          </div>
        )}

        {summary && (
          <>
            {/* KPI Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {/* Total Omzet */}
              <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm flex flex-col justify-between hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Total Omzet
                  </span>
                  <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
                    <DollarSign className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-2xl font-bold text-gray-900 tracking-tight">
                    {formatRupiah(summary.total_revenue)}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Pesanan berstatus valid</p>
                </div>
              </div>

              {/* Pesanan Masuk */}
              <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm flex flex-col justify-between hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Pesanan Masuk
                  </span>
                  <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-2xl font-bold text-gray-900 tracking-tight">
                    {summary.total_orders}
                  </p>
                  <p className="text-xs text-amber-600 font-medium mt-1">
                    {summary.pending_orders} menunggu konfirmasi
                  </p>
                </div>
              </div>

              {/* Pesanan Selesai */}
              <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm flex flex-col justify-between hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Pesanan Selesai
                  </span>
                  <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
                    <CheckCircle className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-2xl font-bold text-gray-900 tracking-tight">
                    {summary.completed_orders}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Transaksi tuntas</p>
                </div>
              </div>

              {/* Menu Terlaris */}
              <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm flex flex-col justify-between hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Menu Terlaris
                  </span>
                  <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl">
                    <Award className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4">
                  <p
                    className="text-base font-bold text-gray-900 truncate"
                    title={summary.top_selling_product || 'Belum ada'}
                  >
                    {summary.top_selling_product || 'Belum ada penjualan'}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Kuantitas tertinggi</p>
                </div>
              </div>

              {/* Tingkat Penolakan */}
              <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm flex flex-col justify-between hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Tingkat Penolakan
                  </span>
                  <div
                    className={`p-2.5 rounded-xl ${
                      summary.rejection_rate > 15
                        ? 'bg-red-50 text-red-600'
                        : 'bg-gray-50 text-gray-600'
                    }`}
                  >
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-2xl font-bold text-gray-900 tracking-tight">
                    {summary.rejection_rate}%
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Pesanan ditolak</p>
                </div>
              </div>
            </div>

            {/* Recharts Data Visualizations */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Tren Penjualan 7 Hari */}
              <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                      <TrendingUp className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-gray-900">Tren Penjualan 7 Hari</h3>
                      <p className="text-xs text-gray-500">Omzet harian dari pesanan valid</p>
                    </div>
                  </div>
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={formattedSalesTrend}
                      margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis
                        dataKey="displayDate"
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderRadius: '12px',
                          border: '1px solid #e2e8f0',
                          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                          fontSize: '12px',
                        }}
                        formatter={(val) => [formatRupiah(val), 'Omzet']}
                        labelFormatter={(label) => `Tanggal: ${label}`}
                      />
                      <Area
                        type="monotone"
                        dataKey="sales"
                        stroke="#4f46e5"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#salesGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Distribusi Jam Ramai */}
              <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-gray-900">Distribusi Jam Ramai</h3>
                      <p className="text-xs text-gray-500">Frekuensi pesanan masuk per jam (0-23)</p>
                    </div>
                  </div>
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={formattedBusyHours}
                      margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis
                        dataKey="displayHour"
                        interval={3}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderRadius: '12px',
                          border: '1px solid #e2e8f0',
                          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                          fontSize: '12px',
                        }}
                        formatter={(val) => [`${val} Pesanan`, 'Jumlah']}
                        labelFormatter={(label) => `Jam: ${label}`}
                      />
                      <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* Promotion Generator Modal */}
      <PromotionGeneratorModal
        isOpen={promoModalOpen}
        onClose={() => setPromoModalOpen(false)}
        products={products}
      />
    </div>
  );
}
