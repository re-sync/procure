import { useState, useEffect, useMemo, useRef } from 'react';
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
  const activeRequest = useRef(null);

  const fetchDeepDiveData = async (selectedDays = days) => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    const { signal } = controller;
    setLoading(true);
    setError(null);
    try {
      const params = selectedDays ? { days: Number(selectedDays) } : {};
      const response = await apiClient.get('/analytics/seller/deep-dive', { params, signal });
      if (signal.aborted) return;
      setDeepDiveData(response.data);
      setBasketPage(1);
    } catch (err) {
      if (signal.aborted) return;
      console.error('Gagal memuat data deep-dive:', err);
      setError('Gagal memuat analitik Data Science toko. Pastikan Anda sudah login.');
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeepDiveData(days);
    return () => activeRequest.current?.abort();
  }, [days]);

  const handleCopyBundle = (item, key) => {
    const text = generateBundlePromoDraft(item, storeName);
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
    fetchDeepDiveData,
    handleCopyBundle,
  };
}
