import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';
import { validateCheckoutForm, buildOrderPayload } from '../utils/checkoutValidation.js';

export function useCheckoutForm({ isOpen, onClose }) {
  const navigate = useNavigate();
  const { items, totalAmount, clearCart, storeId } = useCart();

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
  const submitting = useRef(false);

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
    if (submitting.current || orderResult) return;
    const validation = validateCheckoutForm(formData);
    if (!validation.isValid) {
      setFormErrors(validation.errors);
      return;
    }
    if (!items || items.length === 0) {
      setApiError('Keranjang belanja kosong. Silakan tambahkan menu terlebih dahulu.');
      return;
    }
    if (!storeId) {
      setApiError('Informasi toko tidak ditemukan. Silakan refresh halaman.');
      return;
    }

    submitting.current = true;
    setLoading(true);
    setApiError(null);

    try {
      const payload = buildOrderPayload({ storeId, formData, items });
      const response = await apiClient.post('/orders/checkout', payload);
      clearCart();
      setOrderResult(response.data);
    } catch (err) {
      console.error('Checkout gagal:', err);
      const detail = err.response?.data?.detail;
      setApiError(typeof detail === 'string'
        ? detail
        : 'Gagal memproses pesanan. Periksa kembali data pesanan dan koneksi internet.');
    } finally {
      submitting.current = false;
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
