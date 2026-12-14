import { useState, useEffect, useRef } from 'react';
import apiClient from '../api/client.js';

/**
 * Data pendukung dasbor yang tidak disediakan hook utama:
 * ringkasan tanpa filter kategori, dan (opsional) pola pesanan dari deep-dive.
 * days = '' berarti semua waktu.
 */
export function useStoreInsights({ days = '', withDeepDive = false } = {}) {
  const [data, setData] = useState({ summary: null, deepDive: null });
  const [error, setError] = useState(null);
  const latestRequest = useRef(0);

  const reload = async () => {
    const request = ++latestRequest.current;
    setError(null);
    try {
      const params = days ? { days: Number(days) } : {};
      const [summaryRes, deepDiveRes] = await Promise.all([
        apiClient.get('/analytics/seller/summary', { params }),
        withDeepDive ? apiClient.get('/analytics/seller/deep-dive', { params }) : Promise.resolve(null),
      ]);
      // Abaikan jawaban lama bila periode sudah berganti
      if (request !== latestRequest.current) return;
      setData({ summary: summaryRes.data, deepDive: deepDiveRes?.data ?? null });
    } catch (err) {
      if (request !== latestRequest.current) return;
      console.error('Gagal memuat data pendukung dasbor:', err);
      setError('Gagal memuat saran dan pola pesanan. Silakan coba lagi.');
    }
  };

  useEffect(() => {
    reload();
  }, [days]);

  return { ...data, error, reload };
}
