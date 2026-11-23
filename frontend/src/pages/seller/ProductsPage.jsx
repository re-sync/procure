import React, { useState, useEffect } from 'react';
import {
  Package,
  Plus,
  Search,
  Edit2,
  Sparkles,
  RefreshCw,
  Loader2,
  AlertCircle,
  Check,
  X,
  CheckCircle2,
  XCircle,
  Upload,
} from 'lucide-react';
import SellerNavbar from '../../components/SellerNavbar.jsx';
import PromotionGeneratorModal from '../../components/PromotionGeneratorModal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import apiClient from '../../api/client.js';
import { formatRupiah } from '../../utils/format.js';

export default function ProductsPage() {
  const { seller } = useAuth();
  const storeName = seller?.store?.name || 'Toko Anda';

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMessage, setErrorMessage] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Modal States
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Promo Generator Modal State
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [promoTargetProductId, setPromoTargetProductId] = useState('');

  // Form input state
  const [formData, setFormData] = useState({
    name: '',
    category: '',
    price: '',
    stock: '',
    description: '',
    taste_profile: '',
    main_ingredients: '',
    image_url: '',
    is_active: true,
  });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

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

  const openCreateModal = () => {
    setEditingProduct(null);
    setFormData({
      name: '',
      category: 'Makanan',
      price: '',
      stock: '10',
      description: '',
      taste_profile: '',
      main_ingredients: '',
      image_url: '',
      is_active: true,
    });
    setErrorMessage(null);
    setIsFormModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name || '',
      category: product.category || '',
      price: String(product.price || ''),
      stock: String(product.stock ?? 0),
      description: product.description || '',
      taste_profile: product.taste_profile || '',
      main_ingredients: product.main_ingredients || '',
      image_url: product.image_url || '',
      is_active: Boolean(product.is_active),
    });
    setErrorMessage(null);
    setIsFormModalOpen(true);
  };

  const openPromoForProduct = (productId) => {
    setPromoTargetProductId(productId);
    setPromoModalOpen(true);
  };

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
      const token = window.localStorage.getItem('procura_token');
      const res = await fetch('/api/v1/products/upload-image', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: payload,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || `Gagal mengunggah gambar (${res.status}).`);
      }
      setFormData((prev) => ({ ...prev, image_url: data.image_url }));
    } catch (err) {
      setFormError(err.message || 'Gagal mengunggah gambar.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);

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
        // Update product
        const res = await apiClient.put(`/products/${editingProduct.id}`, payload);
        setProducts((prev) =>
          prev.map((p) => (p.id === editingProduct.id ? res.data : p))
        );
        setSuccessMessage(`Produk "${payload.name}" berhasil diperbarui!`);
      } else {
        // Create product
        const res = await apiClient.post('/products', payload);
        setProducts((prev) => [res.data, ...prev]);
        setSuccessMessage(`Produk "${payload.name}" berhasil ditambahkan!`);
      }
      setIsFormModalOpen(false);
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      const detail = err.response?.data?.detail || 'Gagal menyimpan data produk.';
      setErrorMessage(typeof detail === 'string' ? detail : JSON.stringify(detail));
    } finally {
      setSubmitting(false);
    }
  };

  const filteredProducts = products.filter((p) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      p.name?.toLowerCase().includes(query) ||
      p.category?.toLowerCase().includes(query) ||
      p.main_ingredients?.toLowerCase().includes(query)
    );
  });

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <SellerNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 w-full space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-stone-900">Daftar Menu</h1>
            <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
              Kelola menu, ketersediaan stok, dan harga {storeName}
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={fetchProducts}
              disabled={loading}
              className="inline-flex items-center space-x-1.5 bg-white hover:bg-stone-100 border border-stone-300 text-stone-700 text-xs sm:text-sm font-medium px-3 py-2 rounded transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Segarkan</span>
            </button>

            <button
              onClick={openCreateModal}
              className="inline-flex items-center space-x-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold px-3.5 py-2 rounded transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Menu</span>
            </button>
          </div>
        </div>

        {/* Feedback Messages */}
        {successMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded text-xs sm:text-sm flex items-center space-x-2">
            <Check className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-900 rounded text-xs sm:text-sm flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Search Bar */}
        <div className="bg-white p-3 rounded-lg border border-stone-200 flex items-center justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari berdasarkan nama, kategori, atau bahan..."
              aria-label="Cari menu"
              className="w-full pl-9 pr-3 py-1.5 border border-stone-300 rounded text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <span className="text-xs text-stone-500 font-medium hidden sm:inline ml-3">
            Total {filteredProducts.length} Menu
          </span>
        </div>

        {/* Products Table / List */}
        {loading && products.length === 0 ? (
          <div className="py-16 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-stone-500 mx-auto mb-2" />
            <p className="text-xs text-stone-500">Memuat katalog menu...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-lg p-10 text-center">
            <div className="inline-block p-3 bg-stone-100 text-stone-400 rounded-full mb-2">
              <Package className="w-6 h-6" />
            </div>
            <h2 className="text-sm sm:text-base font-bold text-stone-900 mb-1">Menu masih kosong</h2>
            <p className="text-xs text-stone-500 max-w-sm mx-auto mb-4">
              {searchQuery
                ? `Tidak ada menu yang cocok dengan pencarian "${searchQuery}".`
                : 'Belum ada menu yang didaftarkan pada etalase toko Anda.'}
            </p>
            <button
              onClick={openCreateModal}
              className="inline-flex items-center space-x-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-3 py-2 rounded transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Menu Pertama</span>
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm text-stone-700">
                <thead className="bg-stone-50 border-b border-stone-200 text-xs font-semibold text-stone-600">
                  <tr>
                    <th className="px-4 py-3">Menu</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Harga</th>
                    <th className="px-4 py-3">Stok</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredProducts.map((product) => (
                    <tr key={product.id} className="hover:bg-stone-50 transition">
                      {/* Product Name */}
                      <td className="px-4 py-3">
                        <div className="flex items-center space-x-2.5">
                          {product.image_url ? (
                            <img
                              src={product.image_url}
                              alt={product.name}
                              className="w-10 h-10 object-cover rounded border border-stone-200 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 bg-stone-100 text-stone-500 rounded flex items-center justify-center shrink-0">
                              <Package className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-stone-900 truncate">{product.name}</p>
                            {product.taste_profile && (
                              <p className="text-[11px] text-stone-500 truncate">
                                Rasa: {product.taste_profile}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="text-xs bg-stone-100 text-stone-800 px-2 py-0.5 rounded border border-stone-200">
                          {product.category}
                        </span>
                      </td>

                      {/* Price */}
                      <td className="px-4 py-3 whitespace-nowrap font-bold text-stone-900">
                        {formatRupiah(product.price)}
                      </td>

                      {/* Stock */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded ${
                            product.stock > 5
                              ? 'bg-emerald-50 text-emerald-800'
                              : product.stock > 0
                              ? 'bg-amber-50 text-amber-900'
                              : 'bg-red-50 text-red-800'
                          }`}
                        >
                          {product.stock} porsi
                        </span>
                      </td>

                      {/* Status Toggle Button */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const updated = !product.is_active;
                              await apiClient.put(`/products/${product.id}`, {
                                is_active: updated,
                              });
                              setProducts((prev) =>
                                prev.map((p) =>
                                  p.id === product.id ? { ...p, is_active: updated } : p
                                )
                              );
                              setSuccessMessage(
                                `Status menu "${product.name}" diubah menjadi: ${
                                  updated ? 'Tampil' : 'Disembunyikan'
                                }`
                              );
                              setTimeout(() => setSuccessMessage(null), 3000);
                            } catch (err) {
                              setErrorMessage('Gagal memperbarui status ketersediaan produk.');
                            }
                          }}
                          className={`inline-flex items-center space-x-1.5 text-xs font-medium px-2.5 py-1 rounded border transition cursor-pointer tap-press-sm ${
                            product.is_active
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-stone-100 text-stone-600 border-stone-200 hover:bg-stone-200'
                          }`}
                          title={`Klik untuk ${product.is_active ? 'sembunyikan' : 'tampilkan'} menu`}
                          aria-label={`Ubah status ketersediaan ${product.name}`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full transition-transform duration-150 ${
                              product.is_active ? 'bg-emerald-600 scale-100' : 'bg-stone-400 scale-90'
                            }`}
                          />
                          <span>{product.is_active ? 'Tampil' : 'Disembunyikan'}</span>
                        </button>
                      </td>

                      {/* Action Buttons */}
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center space-x-1.5">
                          <button
                            type="button"
                            onClick={() => openPromoForProduct(product.id)}
                            className="inline-flex items-center space-x-1 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2.5 py-1 rounded transition cursor-pointer"
                            title="Buat teks promosi untuk menu ini"
                          >
                            <Sparkles className="w-3 h-3 text-amber-700" />
                            <span className="hidden sm:inline">Promosi</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="inline-flex items-center space-x-1 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 border border-stone-300 px-2.5 py-1 rounded transition cursor-pointer"
                            title="Ubah data menu"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Add / Edit Product Modal */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 flex items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="product-form-title">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden border border-stone-200">
            <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <h2 id="product-form-title" className="text-base font-bold text-stone-900">
                {editingProduct ? 'Ubah Data Menu' : 'Tambah Menu Baru'}
              </h2>
              <button
                onClick={() => setIsFormModalOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded transition cursor-pointer"
                aria-label="Tutup form produk"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-5 overflow-y-auto space-y-3.5 text-left text-xs sm:text-sm">
              <div>
                <label htmlFor="p_name" className="block text-xs font-semibold text-stone-800 mb-1">
                  Nama Menu <span className="text-red-600">*</span>
                </label>
                <input
                  id="p_name"
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Contoh: Pizza Daging Asap"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="p_category" className="block text-xs font-semibold text-stone-800 mb-1">
                    Kategori <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="p_category"
                    type="text"
                    required
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    placeholder="Pizza, Frozen, Minuman"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label htmlFor="p_price" className="block text-xs font-semibold text-stone-800 mb-1">
                    Harga (Rp) <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="p_price"
                    type="number"
                    min="1"
                    required
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    placeholder="Contoh: 45000"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="p_stock" className="block text-xs font-semibold text-stone-800 mb-1">
                    Stok Tersedia <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="p_stock"
                    type="number"
                    min="0"
                    required
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                    placeholder="Jumlah porsi/stok"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label htmlFor="p_active" className="block text-xs font-semibold text-stone-800 mb-1">
                    Status Menu
                  </label>
                  <select
                    id="p_active"
                    value={formData.is_active ? 'true' : 'false'}
                    onChange={(e) =>
                      setFormData({ ...formData, is_active: e.target.value === 'true' })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="true">Tampil di Etalase</option>
                    <option value="false">Sembunyikan Sementara</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="p_desc" className="block text-xs font-semibold text-stone-800 mb-1">
                  Deskripsi Menu
                </label>
                <textarea
                  id="p_desc"
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Keterangan porsi, topping, atau cara saji"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="p_taste" className="block text-xs font-semibold text-stone-800 mb-1">
                    Profil Rasa
                  </label>
                  <input
                    id="p_taste"
                    type="text"
                    value={formData.taste_profile}
                    onChange={(e) => setFormData({ ...formData, taste_profile: e.target.value })}
                    placeholder="Gurih, Pedas, Keju"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label htmlFor="p_ingredients" className="block text-xs font-semibold text-stone-800 mb-1">
                    Bahan Utama
                  </label>
                  <input
                    id="p_ingredients"
                    type="text"
                    value={formData.main_ingredients}
                    onChange={(e) =>
                      setFormData({ ...formData, main_ingredients: e.target.value })
                    }
                    placeholder="Daging sapi, keju mozzarella"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-800 mb-1">
                  Foto Menu
                </label>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleImageUpload(file);
                  }}
                  className={`relative border-2 border-dashed rounded-lg p-3 text-center transition ${
                    isDragging
                      ? 'border-amber-500 bg-amber-50'
                      : 'border-stone-300 hover:border-amber-400 bg-stone-50/50'
                  }`}
                >
                  <input
                    id="p_img_file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleImageUpload(file);
                    }}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  {uploadingImage ? (
                    <div className="flex items-center justify-center space-x-2 py-2 text-xs text-amber-700">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Mengunggah foto...</span>
                    </div>
                  ) : formData.image_url ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={formData.image_url}
                          alt="Preview"
                          className="w-10 h-10 rounded object-cover border border-stone-200 shrink-0"
                        />
                        <div className="text-left min-w-0">
                          <p className="text-xs font-medium text-emerald-700">
                            Foto siap digunakan (WebP)
                          </p>
                          <p className="text-[11px] text-stone-500 truncate">
                            {formData.image_url}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFormData({ ...formData, image_url: '' });
                        }}
                        className="relative z-10 text-xs text-red-600 hover:text-red-700 font-medium px-2 py-1 rounded hover:bg-red-50"
                      >
                        Hapus
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center py-1.5 text-stone-500">
                      <Upload className="w-5 h-5 mb-1 text-stone-400" />
                      <p className="text-xs font-medium text-stone-700">
                        Seret & lepas foto ke sini, atau klik untuk pilih file
                      </p>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        JPG, PNG, WEBP (Maks. 5MB)
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-2">
                  <label htmlFor="p_img" className="block text-[11px] text-stone-500 mb-1">
                    Atau masukkan tautan gambar (opsional)
                  </label>
                  <input
                    id="p_img"
                    type="text"
                    value={formData.image_url}
                    onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                    placeholder="https://... atau /uploads/products/..."
                    className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                {formError && (
                  <p className="mt-2 text-xs text-red-600 bg-red-50 border border-red-200 rounded px-2.5 py-1.5">
                    {formError}
                  </p>
                )}
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-3.5 py-1.5 border border-stone-300 text-stone-700 rounded text-xs sm:text-sm font-medium hover:bg-stone-50 transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 disabled:bg-stone-300 text-white rounded text-xs sm:text-sm font-semibold transition inline-flex items-center space-x-1.5 cursor-pointer"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingProduct ? 'Simpan Menu' : 'Tambah Menu'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Promotion Generator Modal */}
      <PromotionGeneratorModal
        isOpen={promoModalOpen}
        onClose={() => setPromoModalOpen(false)}
        initialProductId={promoTargetProductId}
        products={products}
      />
    </div>
  );
}
