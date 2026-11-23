import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';
import { validateCheckoutForm, buildOrderPayload } from '../utils/checkoutValidation.js';

export function useCheckoutForm({ isOpen, onClose, propStoreId }) {
  const navigate = useNavigate();
  const { items, totalAmount, clearCart, storeId: cartStoreId } = useCart();
  const effectiveStoreId = propStoreId || cartStoreId;

  const [formData, setFormData] = useState({
    customer_name: '',
    customer_phone: '',
    customer_address: '',
    customer_note: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [orderResult, setOrderResult] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setFormErrors({});
      setApiError(null);
      setOrderResult(null);
    }
  }, [isOpen]);

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
    if (apiError) setApiError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validation = validateCheckoutForm(formData);
    if (!validation.isValid) {
      setFormErrors(validation.errors);
      return;
    }
    if (!items || items.length === 0) {
      setApiError('Keranjang belanja kosong. Silakan tambahkan menu terlebih dahulu.');
      return;
    }
    if (!effectiveStoreId) {
      setApiError('Informasi toko tidak ditemukan. Silakan refresh halaman.');
      return;
    }

    setLoading(true);
    setApiError(null);

    try {
      const payload = buildOrderPayload({ storeId: effectiveStoreId, formData, items });
      const response = await apiClient.post('/orders/checkout', payload);
      clearCart();
      setOrderResult(response.data);
    } catch (err) {
      console.error('Checkout gagal:', err);
      const detail =
        err.response?.data?.detail ||
        'Gagal memproses pesanan. Pastikan koneksi internet lancar atau stok mencukupi.';
      setApiError(typeof detail === 'string' ? detail : JSON.stringify(detail));
    } finally {
      setLoading(false);
    }
  };

  const handleWhatsAppClick = () => {
    if (orderResult?.whatsapp_redirect_url) {
      window.open(orderResult.whatsapp_redirect_url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleTrackOrderClick = () => {
    if (orderResult?.id) {
      onClose();
      navigate(`/order/${orderResult.id}`);
    }
  };

  return {
    items,
    totalAmount,
    formData,
    formErrors,
    loading,
    apiError,
    orderResult,
    handleChange,
    handleSubmit,
    handleWhatsAppClick,
    handleTrackOrderClick,
  };
}
