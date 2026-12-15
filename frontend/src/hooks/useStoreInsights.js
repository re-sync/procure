import { useState, useEffect, useRef } from 'react';
import apiClient from '../api/client.js';

/**
 * Data pendukung dasbor yang tidak disediakan hook utama:
 * ringkasan tanpa filter kategori, dan (opsional) pola pesanan dari deep-dive.
 * days = '' berarti semua waktu.
 * withSummary = false: ringkasan tidak diambil (pemanggil sudah punya data yang sama), jadi
 * tidak ada permintaan /analytics/seller/summary ganda.
 */
export function useStoreInsights({ days = '', withDeepDive = false, withSummary = true } = {}) {
  const [data, setData] = useState({ summary: null, deepDive: null });
  const [error, setError] = useState(null);
  const activeRequest = useRef(null);

  const reload = async () => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    const { signal } = controller;
    setError(null);
    const params = days ? { days: Number(days) } : {};
    const [summary, deepDive] = await Promise.allSettled([
      withSummary ? apiClient.get('/analytics/seller/summary', { params, signal }) : Promise.resolve(null),
      withDeepDive ? apiClient.get('/analytics/seller/deep-dive', { params, signal }) : Promise.resolve(null),
    ]);
    if (signal.aborted) return;
    setData({
      summary: summary.value?.data ?? null,
      deepDive: deepDive.value?.data ?? null,
    });
    if (summary.status === 'rejected' || deepDive.status === 'rejected') {
      setError('Gagal memuat saran dan pola pesanan. Silakan coba lagi.');
    }
  };

  useEffect(() => {
    reload();
    return () => activeRequest.current?.abort();
  }, [days, withDeepDive, withSummary]);

  return { ...data, error, reload };
}
