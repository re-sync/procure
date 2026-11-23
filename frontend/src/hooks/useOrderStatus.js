import { useState, useEffect, useCallback } from 'react';
import apiClient from '../api/client.js';

export function useOrderStatus(orderId) {
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchOrder = useCallback(() => {
    if (!orderId) return;
    setLoading(true);
    setError(null);

    apiClient
      .get(`/orders/${orderId}`)
      .then((res) => setOrder(res.data))
      .catch((err) => {
        console.error('Gagal memuat status pesanan:', err);
        setError(
          err.response?.status === 404
            ? 'Pesanan tidak ditemukan. Periksa kembali ID pesanan Anda.'
            : 'Terjadi kesalahan saat memuat status pesanan. Silakan coba beberapa saat lagi.'
        );
      })
      .finally(() => setLoading(false));
  }, [orderId]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const handleWhatsAppClick = () => {
    if (order?.whatsapp_redirect_url) {
      window.open(order.whatsapp_redirect_url, '_blank', 'noopener,noreferrer');
    }
  };

  return { order, loading, error, fetchOrder, handleWhatsAppClick };
}
