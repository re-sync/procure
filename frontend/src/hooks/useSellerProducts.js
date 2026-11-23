import { useState, useEffect, useMemo } from 'react';
import apiClient from '../api/client.js';

export function useSellerProducts() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMessage, setErrorMessage] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchProducts = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.get('/products');
      setProducts(res.data?.items || []);
    } catch (err) {
      console.error('Gagal mengambil produk:', err);
      setErrorMessage('Gagal memuat katalog produk toko.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const flashSuccess = (msg) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 3000);
  };

  const handleProductSaved = (saved, isEdit) => {
    if (isEdit) {
      setProducts((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
      flashSuccess(`Produk "${saved.name}" berhasil diperbarui!`);
    } else {
      setProducts((prev) => [saved, ...prev]);
      flashSuccess(`Produk "${saved.name}" berhasil ditambahkan!`);
    }
  };

  const handleToggleActive = async (product) => {
    try {
      const updated = !product.is_active;
      await apiClient.put(`/products/${product.id}`, { is_active: updated });
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, is_active: updated } : p))
      );
      flashSuccess(
        `Status menu "${product.name}" diubah menjadi: ${updated ? 'Tampil' : 'Disembunyikan'}`
      );
    } catch {
      setErrorMessage('Gagal memperbarui status ketersediaan produk.');
    }
  };

  const requestDeleteProduct = (product) => {
    setErrorMessage(null);
    setDeleteTarget(product);
  };

  const cancelDeleteProduct = () => {
    if (!deleting) setDeleteTarget(null);
  };

  const confirmDeleteProduct = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMessage(null);
    try {
      await apiClient.delete(`/products/${deleteTarget.id}`);
      setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      flashSuccess(`Produk "${deleteTarget.name}" berhasil dihapus.`);
      setDeleteTarget(null);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setErrorMessage(
        typeof detail === 'string'
          ? detail
          : 'Gagal menghapus produk. Menu mungkin sudah memiliki riwayat pesanan.'
      );
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return products;
    const query = searchQuery.toLowerCase();
    return products.filter(
      (p) =>
        p.name?.toLowerCase().includes(query) ||
        p.category?.toLowerCase().includes(query) ||
        p.main_ingredients?.toLowerCase().includes(query)
    );
  }, [products, searchQuery]);

  return {
    products,
    filteredProducts,
    loading,
    searchQuery,
    setSearchQuery,
    errorMessage,
    setErrorMessage,
    successMessage,
    fetchProducts,
    handleProductSaved,
    handleToggleActive,
    deleteTarget,
    deleting,
    requestDeleteProduct,
    cancelDeleteProduct,
    confirmDeleteProduct,
  };
}
