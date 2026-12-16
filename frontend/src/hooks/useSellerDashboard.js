import { useState, useEffect, useMemo, useRef } from 'react';
import apiClient from '../api/client.js';

export function useSellerDashboard() {
  const [summary, setSummary] = useState(null);
  const [products, setProducts] = useState([]);
  const [days, setDays] = useState('');
  // Filter kategori; '' = semua kategori. Pilihan diambil dari summary.available_categories
  const [category, setCategory] = useState('');
  // Apakah summary yang sedang dipegang diambil tanpa filter. Bisa beda dari filter yang dipilih
  // selama pemuatan baru belum selesai atau gagal.
  const [summaryIsStoreWide, setSummaryIsStoreWide] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const activeRequest = useRef(null);

  const fetchDashboardData = async (selectedDays = days, selectedCategory = category) => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    const { signal } = controller;
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (selectedDays) params.days = Number(selectedDays);
      if (selectedCategory) params.category = selectedCategory;
      const [summaryRes, productsRes] = await Promise.all([
        apiClient.get('/analytics/seller/summary', { params, signal }),
        apiClient.get('/products', { signal }).catch(() => ({ data: { items: [] } })),
      ]);
      if (signal.aborted) return;
      setSummary(summaryRes.data);
      setSummaryIsStoreWide(!selectedDays && !selectedCategory);
      setProducts(productsRes.data?.items || []);
    } catch (err) {
      if (signal.aborted) return;
      console.error('Gagal memuat analitik dashboard:', err);
      setError('Gagal memuat data analitik toko. Silakan periksa koneksi atau coba lagi.');
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData(days, category);
    return () => activeRequest.current?.abort();
  }, [days, category]);

  const formattedSalesTrend = useMemo(
    () =>
      (summary?.sales_trend_7d || []).map((item) => {
        const parts = item.date.split('-');
        return {
          ...item,
          displayDate: parts.length === 3 ? `${parts[2]}/${parts[1]}` : item.date,
        };
      }),
    [summary]
  );

  const formattedBusyHours = useMemo(
    () =>
      (summary?.busy_hours_distribution || []).map((item) => ({
        ...item,
        displayHour: `${String(item.hour).padStart(2, '0')}:00`,
      })),
    [summary]
  );

  return {
    summary,
    summaryIsStoreWide,
    products,
    days,
    setDays,
    category,
    setCategory,
    loading,
    error,
    formattedSalesTrend,
    formattedBusyHours,
    fetchDashboardData,
  };
}
