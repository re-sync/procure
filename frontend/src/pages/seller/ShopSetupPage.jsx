import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import ShopSetupTour from '../../components/organisms/ShopSetupTour.jsx';

/**
 * Seller shop setup route (/seller/setup), shown after the category picker.
 * Saves the tour's fields to the seller's own store, then goes to "add first product"
 * (/seller/products?tambah=1 opens the product form) or to the dashboard.
 */
export default function ShopSetupPage() {
  const { seller } = useAuth();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  const goDashboard = () => navigate('/seller/dashboard', { replace: true });

  const handleFinish = async (fields, { addProduct }) => {
    setSaving(true);
    try {
      await apiClient.patch('/stores/me', fields);
    } catch (e) {
      // Setup is optional polish; never trap a new seller here if saving fails.
      console.error('Gagal menyimpan pengaturan toko:', e);
    } finally {
      setSaving(false);
      navigate(addProduct ? '/seller/products?tambah=1' : '/seller/dashboard', { replace: true });
    }
  };

  if (!seller?.store) return null;

  return <ShopSetupTour store={seller.store} saving={saving} onFinish={handleFinish} onSkip={goDashboard} />;
}