import React, { useState } from 'react';
import { Package, Plus, RefreshCw, Loader2 } from 'lucide-react';
import SellerNavbar from '../../components/organisms/SellerNavbar.jsx';
import ProductDetailModal from '../../components/organisms/ProductDetailModal.jsx';
import ProductFormModal from '../../components/organisms/ProductFormModal.jsx';
import PromotionGeneratorModal from '../../components/organisms/PromotionGeneratorModal.jsx';
import SellerProductList from '../../components/organisms/SellerProductList.jsx';
import AlertBanner from '../../components/atoms/AlertBanner.jsx';
import ConfirmModal from '../../components/molecules/ConfirmModal.jsx';
import PageHeader from '../../components/molecules/PageHeader.jsx';
import EmptyState from '../../components/molecules/EmptyState.jsx';
import SearchInput from '../../components/molecules/SearchInput.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSellerProducts } from '../../hooks/useSellerProducts.js';

export default function ProductsPage() {
  const { seller } = useAuth();
  const storeName = seller?.store?.name || 'Toko Anda';

  const {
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
  } = useSellerProducts();

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [detailProduct, setDetailProduct] = useState(null);
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [promoTargetProductId, setPromoTargetProductId] = useState('');

  const openCreateModal = () => {
    setEditingProduct(null);
    setErrorMessage(null);
    setIsFormModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setErrorMessage(null);
    setIsFormModalOpen(true);
  };

  const openPromoForProduct = (productId) => {
    setPromoTargetProductId(productId);
    setPromoModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <SellerNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 w-full space-y-5">
        <PageHeader
          title="Daftar Menu"
          subtitle={`Kelola menu, ketersediaan stok, dan harga ${storeName}`}
          actions={
            <>
              <button
                type="button"
                onClick={fetchProducts}
                disabled={loading}
                className="inline-flex items-center space-x-1.5 bg-white hover:bg-stone-100 border border-stone-300 text-stone-700 text-xs sm:text-sm font-medium px-3 py-2 rounded transition cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Segarkan</span>
              </button>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center space-x-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold px-3.5 py-2 rounded transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Menu</span>
              </button>
            </>
          }
        />

        <AlertBanner variant="success">{successMessage}</AlertBanner>
        <AlertBanner variant="error">{errorMessage}</AlertBanner>

        <div className="bg-white p-3 rounded-lg border border-stone-200 flex items-center justify-between">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Cari berdasarkan nama, kategori, atau bahan..."
            ariaLabel="Cari menu"
            className="flex-1 max-w-sm"
          />
          <span className="text-xs text-stone-600 font-medium hidden sm:inline ml-3">
            Total {filteredProducts.length} Menu
          </span>
        </div>

        {loading && products.length === 0 ? (
          <div className="py-16 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-stone-500 mx-auto mb-2" />
            <p className="text-xs text-stone-600">Memuat katalog menu...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <EmptyState
            icon={<Package className="w-6 h-6" />}
            title="Menu masih kosong"
            description={
              searchQuery
                ? `Tidak ada menu yang cocok dengan pencarian "${searchQuery}".`
                : 'Belum ada menu yang didaftarkan pada etalase toko Anda.'
            }
            action={
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center space-x-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-3 py-2 rounded transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Menu Pertama</span>
              </button>
            }
          />
        ) : (
          <SellerProductList
            products={filteredProducts}
            onToggleActive={handleToggleActive}
            onViewDetail={(product) => setDetailProduct(product)}
            onEdit={openEditModal}
            onDelete={requestDeleteProduct}
            onPromo={openPromoForProduct}
          />
        )}
      </main>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={cancelDeleteProduct}
        onConfirm={confirmDeleteProduct}
        title="Hapus Menu?"
        message={
          deleteTarget
            ? `Menu "${deleteTarget.name}" akan dihapus permanen dari etalase toko Anda.`
            : ''
        }
        confirmLabel="Hapus Menu"
        confirmVariant="danger"
        loading={deleting}
      />

      <ProductDetailModal
        isOpen={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        product={detailProduct}
        onEdit={openEditModal}
      />

      <ProductFormModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        editingProduct={editingProduct}
        onSaved={handleProductSaved}
      />

      <PromotionGeneratorModal
        isOpen={promoModalOpen}
        onClose={() => setPromoModalOpen(false)}
        initialProductId={promoTargetProductId}
        products={products}
      />
    </div>
  );
}
