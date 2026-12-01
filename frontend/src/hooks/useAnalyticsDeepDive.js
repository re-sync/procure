import { useState, useEffect, useMemo } from 'react';
import apiClient from '../api/client.js';
import {
  buildHeatmapMatrix,
  findPeakSlot,
  summarizeBusyTime,
  generateBundlePromoDraft,
} from '../utils/analyticsDeepDive.js';

export function useAnalyticsDeepDive(storeName, pageSize = 3) {
  const [deepDiveData, setDeepDiveData] = useState(null);
  const [days, setDays] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);
  const [basketPage, setBasketPage] = useState(1);

  const fetchDeepDiveData = async (selectedDays = days) => {
    setLoading(true);
    setError(null);
    try {
      const params = selectedDays ? { days: Number(selectedDays) } : {};
      const response = await apiClient.get('/analytics/seller/deep-dive', { params });
      setDeepDiveData(response.data);
      setBasketPage(1);
    } catch (err) {
      console.error('Gagal memuat data deep-dive:', err);
      setError('Gagal memuat analitik Data Science toko. Pastikan Anda sudah login.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeepDiveData(days);
  }, [days]);

  const handleCopyBundle = (item, key) => {
    const text = generateBundlePromoDraft(item, 10, storeName);
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const allBaskets = deepDiveData?.basket_cooccurrence || [];
  const totalBasketPages = Math.max(1, Math.ceil(allBaskets.length / pageSize));
  const safeBasketPage = Math.min(basketPage, totalBasketPages);
  const paginatedBaskets = useMemo(() => {
    const start = (safeBasketPage - 1) * pageSize;
    return allBaskets.slice(start, start + pageSize);
  }, [allBaskets, safeBasketPage, pageSize]);

  const heatmapCells = deepDiveData?.heatmap || [];
  const heatmapMatrix = useMemo(() => buildHeatmapMatrix(heatmapCells), [heatmapCells]);
  const maxOrderCount = useMemo(
    () => Math.max(...heatmapCells.map((c) => c.order_count), 0),
    [heatmapCells]
  );
  const peakSlot = useMemo(() => findPeakSlot(heatmapCells), [heatmapCells]);
  const busyTime = useMemo(() => summarizeBusyTime(heatmapCells), [heatmapCells]);

  const recommendationMetrics = deepDiveData?.recommendation_metrics || [];
  const chartData = useMemo(
    () =>
      recommendationMetrics.map((m) => ({
        name: m.model_name
          .replace('Baseline ', '')
          .replace('Collaborative ', '')
          .replace('Item-Based ', ''),
        fullName: m.model_name,
        'Precision@2 (%)': Number((m.precision_at_2 * 100).toFixed(1)),
        'Precision@4 (%)': Number((m.precision_at_4 * 100).toFixed(1)),
        'Hit Rate (%)': Number((m.hit_rate * 100).toFixed(1)),
      })),
    [recommendationMetrics]
  );

  const bestModel = useMemo(
    () =>
      recommendationMetrics.reduce(
        (max, cur) => (cur.hit_rate > (max?.hit_rate || 0) ? cur : max),
        recommendationMetrics[0] || null
      ),
    [recommendationMetrics]
  );

  return {
    deepDiveData,
    days,
    setDays,
    loading,
    error,
    copiedKey,
    basketPage: safeBasketPage,
    totalBasketPages,
    paginatedBaskets,
    setBasketPage,
    heatmapMatrix,
    maxOrderCount,
    peakSlot,
    busyTime,
    recommendationMetrics,
    chartData,
    bestModel,
    fetchDeepDiveData,
    handleCopyBundle,
  };
}
