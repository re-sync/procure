import { useState, useEffect, useMemo } from 'react';
import apiClient from '../api/client.js';

export function useSellerDashboard() {
  const [summary, setSummary] = useState(null);
  const [products, setProducts] = useState([]);
  const [days, setDays] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboardData = async (selectedDays = days) => {
    setLoading(true);
    setError(null);
    try {
      const params = selectedDays ? { days: Number(selectedDays) } : {};
      const [summaryRes, productsRes] = await Promise.all([
        apiClient.get('/analytics/seller/summary', { params }),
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
    fetchDashboardData(days);
  }, [days]);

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
    products,
    days,
    setDays,
    loading,
    error,
    formattedSalesTrend,
    formattedBusyHours,
    fetchDashboardData,
  };
}
