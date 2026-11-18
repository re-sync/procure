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
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <SellerNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 w-full space-y-6">
        {/* Header Toko */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2.5">
              <h1 className="text-xl sm:text-2xl font-bold text-stone-900">{storeName}</h1>
              {storeSlug && (
                <span className="text-xs bg-stone-200 text-stone-700 px-2 py-0.5 rounded font-mono">
                  /{storeSlug}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
              Ringkasan penjualan, pesanan masuk, dan pembuatan materi promosi WhatsApp.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => fetchDashboardData()}
              disabled={loading}
              className="inline-flex items-center space-x-1.5 bg-white hover:bg-stone-100 text-stone-700 border border-stone-300 text-xs sm:text-sm font-medium px-3 py-2 rounded transition cursor-pointer"
              title="Perbarui Data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>

            {storeSlug && (
              <Link
                to={`/${storeSlug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center space-x-1.5 bg-white hover:bg-stone-100 text-stone-700 border border-stone-300 text-xs sm:text-sm font-medium px-3 py-2 rounded transition"
              >
                <ExternalLink className="w-3.5 h-3.5 text-stone-500" />
                <span>Lihat Etalase</span>
              </Link>
            )}

            <button
              onClick={() => setPromoModalOpen(true)}
              className="inline-flex items-center space-x-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-medium px-3.5 py-2 rounded transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Tulis Promosi</span>
            </button>

            <Link
              to="/seller/orders"
              className="inline-flex items-center space-x-1.5 bg-stone-900 hover:bg-stone-800 text-white text-xs sm:text-sm font-medium px-3.5 py-2 rounded transition"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Daftar Pesanan</span>
            </Link>
          </div>
        </div>

        {/* Insight Ringkas */}
        {summary?.actionable_insight && (
          <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-4 flex items-start space-x-3">
            <div className="p-2 bg-amber-600 text-white rounded shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="flex-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900 block mb-0.5">
                Catatan Penjualan
              </span>
              <p className="text-xs sm:text-sm text-stone-800 leading-relaxed">
                {summary.actionable_insight}
              </p>
            </div>
          </div>
        )}

        {/* Loading / Error States */}
        {loading && !summary && (
          <div className="py-16 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-stone-500 mx-auto mb-2" />
            <p className="text-xs text-stone-500">Memuat data toko...</p>
          </div>
        )}

        {error && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded text-red-800 text-xs sm:text-sm">
            {error}
          </div>
        )}

        {summary && (
          <>
            {/* Kartu Ringkasan Metrik */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              <div className="bg-white p-4 rounded-lg border border-stone-200 flex flex-col justify-between">
                <span className="text-xs font-semibold text-stone-500">Total Omzet</span>
                <div className="mt-2">
                  <p className="text-xl sm:text-2xl font-bold text-stone-900">
                    {formatRupiah(summary.total_revenue)}
                  </p>
                  <p className="text-[11px] text-stone-500 mt-0.5">Pesanan berhasil</p>
                </div>
              </div>

              <div className="bg-white p-4 rounded-lg border border-stone-200 flex flex-col justify-between">
                <span className="text-xs font-semibold text-stone-500">Total Pesanan</span>
                <div className="mt-2">
                  <p className="text-xl sm:text-2xl font-bold text-stone-900">
                    {summary.total_orders}
                  </p>
                  <p className="text-[11px] text-amber-800 font-medium mt-0.5">
                    {summary.pending_orders} menunggu konfirmasi
                  </p>
                </div>
              </div>

              <div className="bg-white p-4 rounded-lg border border-stone-200 flex flex-col justify-between">
                <span className="text-xs font-semibold text-stone-500">Pesanan Selesai</span>
                <div className="mt-2">
                  <p className="text-xl sm:text-2xl font-bold text-stone-900">
                    {summary.completed_orders}
                  </p>
                  <p className="text-[11px] text-stone-500 mt-0.5">Transaksi tuntas</p>
                </div>
              </div>

              <div className="bg-white p-4 rounded-lg border border-stone-200 flex flex-col justify-between">
                <span className="text-xs font-semibold text-stone-500">Menu Terlaris</span>
                <div className="mt-2">
                  <p
                    className="text-sm sm:text-base font-bold text-stone-900 truncate"
                    title={summary.top_selling_product || 'Belum ada'}
                  >
                    {summary.top_selling_product || 'Belum ada pesanan'}
                  </p>
                  <p className="text-[11px] text-stone-500 mt-0.5">Paling sering dipesan</p>
                </div>
              </div>

              <div className="bg-white p-4 rounded-lg border border-stone-200 flex flex-col justify-between">
                <span className="text-xs font-semibold text-stone-500">Tingkat Penolakan</span>
                <div className="mt-2">
                  <p className="text-xl sm:text-2xl font-bold text-stone-900">
                    {summary.rejection_rate}%
                  </p>
                  <p className="text-[11px] text-stone-500 mt-0.5">Pesanan dibatalkan/ditolak</p>
                </div>
              </div>
            </div>

            {/* Grafik Recharts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              <div className="bg-white p-4 sm:p-5 rounded-lg border border-stone-200 space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-stone-900">Tren Penjualan 7 Hari</h3>
                  <p className="text-xs text-stone-500">Total nilai pesanan valid per hari</p>
                </div>

                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={formattedSalesTrend}
                      margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#d97706" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#d97706" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f5f5f4" />
                      <XAxis
                        dataKey="displayDate"
                        tick={{ fontSize: 11, fill: '#78716c' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#78716c' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderRadius: '6px',
                          border: '1px solid #e7e5e4',
                          fontSize: '12px',
                        }}
                        formatter={(val) => [formatRupiah(val), 'Omzet']}
                        labelFormatter={(label) => `Tanggal: ${label}`}
                      />
                      <Area
                        type="monotone"
                        dataKey="sales"
                        stroke="#d97706"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#salesGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white p-4 sm:p-5 rounded-lg border border-stone-200 space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-stone-900">Distribusi Jam Ramai</h3>
                  <p className="text-xs text-stone-500">Frekuensi pesanan masuk per jam</p>
                </div>

                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={formattedBusyHours}
                      margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f5f5f4" />
                      <XAxis
                        dataKey="displayHour"
                        interval={3}
                        tick={{ fontSize: 11, fill: '#78716c' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#78716c' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderRadius: '6px',
                          border: '1px solid #e7e5e4',
                          fontSize: '12px',
                        }}
                        formatter={(val) => [`${val} Pesanan`, 'Jumlah']}
                        labelFormatter={(label) => `Jam: ${label}`}
                      />
                      <Bar dataKey="count" fill="#78716c" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      <PromotionGeneratorModal
        isOpen={promoModalOpen}
        onClose={() => setPromoModalOpen(false)}
        products={products}
      />
    </div>
  );
}
