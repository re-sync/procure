import { useState, useEffect, useMemo } from 'react';
import apiClient from '../api/client.js';
import { getOrderStatusConfig } from '../utils/checkoutValidation.js';

export function useSellerOrders() {
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [rejectOrderId, setRejectOrderId] = useState(null);

  const fetchOrders = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.get('/orders');
      setOrders(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Gagal mengambil daftar pesanan:', err);
      setErrorMessage('Gagal memuat daftar pesanan. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const applyOrderStatus = async (orderId, newStatus) => {
    setActionLoadingId(orderId);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await apiClient.patch(`/orders/${orderId}/status`, { status: newStatus });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...res.data } : o)));
      const statusConfig = getOrderStatusConfig(newStatus);
      setSuccessMessage(
        `Pesanan #${orderId.slice(0, 8)} berhasil diubah menjadi: ${statusConfig.label}`
      );
      setTimeout(() => setSuccessMessage(null), 3500);
    } catch (err) {
      setErrorMessage(err.response?.data?.detail || 'Gagal mengubah status pesanan.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleUpdateStatus = (orderId, newStatus) => {
    if (newStatus === 'DITOLAK') {
      setRejectOrderId(orderId);
      return;
    }
    applyOrderStatus(orderId, newStatus);
  };

  const cancelRejectOrder = () => {
    if (!actionLoadingId) setRejectOrderId(null);
  };

  const confirmRejectOrder = async () => {
    if (!rejectOrderId) return;
    const targetId = rejectOrderId;
    await applyOrderStatus(targetId, 'DITOLAK');
    setRejectOrderId(null);
  };

  const filteredOrders = useMemo(
    () => (activeTab === 'ALL' ? orders : orders.filter((o) => o.status === activeTab)),
    [orders, activeTab]
  );

  const getTabCount = (tabId) =>
    tabId === 'ALL' ? orders.length : orders.filter((o) => o.status === tabId).length;

  return {
    orders,
    filteredOrders,
    activeTab,
    setActiveTab,
    loading,
    actionLoadingId,
    errorMessage,
    successMessage,
    fetchOrders,
    handleUpdateStatus,
    getTabCount,
    rejectOrderId,
    cancelRejectOrder,
    confirmRejectOrder,
  };
}
