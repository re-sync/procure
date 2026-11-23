import { useEffect, useState } from 'react';
import apiClient from '../api/client.js';

const EMPTY_FORM = {
  name: '',
  category: 'Makanan',
  price: '',
  stock: '10',
  description: '',
  taste_profile: '',
  main_ingredients: '',
  image_url: '',
  is_active: true,
};

export function useProductForm({ isOpen, editingProduct, onSaved, onClose }) {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    if (editingProduct) {
      setFormData({
        name: editingProduct.name || '',
        category: editingProduct.category || '',
        price: String(editingProduct.price || ''),
        stock: String(editingProduct.stock ?? 0),
        description: editingProduct.description || '',
        taste_profile: editingProduct.taste_profile || '',
        main_ingredients: editingProduct.main_ingredients || '',
        image_url: editingProduct.image_url || '',
        is_active: Boolean(editingProduct.is_active),
      });
    } else {
      setFormData(EMPTY_FORM);
    }
  }, [isOpen, editingProduct]);

  const handleImageUpload = async (file) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFormError('Format gambar harus JPG, PNG, atau WEBP.');
      return;
    }

    setUploadingImage(true);
    setFormError('');
    try {
      const payload = new FormData();
      payload.append('file', file);
      const res = await apiClient.post('/products/upload-image', payload);
      setFormData((prev) => ({ ...prev, image_url: res.data.image_url }));
    } catch (err) {
      const detail = err.response?.data?.detail;
      setFormError(detail || err.message || 'Gagal mengunggah gambar.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError('');

    const payload = {
      name: formData.name.trim(),
      category: formData.category.trim(),
      price: Number(formData.price),
      stock: Number(formData.stock),
      description: formData.description.trim() || null,
      taste_profile: formData.taste_profile.trim() || null,
      main_ingredients: formData.main_ingredients.trim() || null,
      image_url: formData.image_url.trim() || null,
      is_active: formData.is_active,
    };

    try {
      if (editingProduct) {
        const res = await apiClient.put(`/products/${editingProduct.id}`, payload);
        onSaved(res.data, true);
      } else {
        const res = await apiClient.post('/products', payload);
        onSaved(res.data, false);
      }
      onClose();
    } catch (err) {
      const detail = err.response?.data?.detail || 'Gagal menyimpan data produk.';
      setFormError(typeof detail === 'string' ? detail : JSON.stringify(detail));
    } finally {
      setSubmitting(false);
    }
  };

  return {
    formData,
    setFormData,
    submitting,
    uploadingImage,
    isDragging,
    setIsDragging,
    formError,
    handleImageUpload,
    handleSubmit,
  };
}
