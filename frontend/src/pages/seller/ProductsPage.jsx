import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Package, Plus, RefreshCw } from 'lucide-react';
import SellerNavbar from '../../components/organisms/SellerNavbar.jsx';
import ProductDetailModal from '../../components/organisms/ProductDetailModal.jsx';
import ProductFormModal from '../../components/organisms/ProductFormModal.jsx';
import PromotionGeneratorModal from '../../components/organisms/PromotionGeneratorModal.jsx';
import SellerProductList from '../../components/organisms/SellerProductList.jsx';
import AlertBanner from '../../components/atoms/AlertBanner.jsx';
import ConfirmModal from '../../components/molecules/ConfirmModal.jsx';
import {
  SellerPage,
  PageTitle,
  PillButton,
  Chip,
  LoadingBlock,
  EmptyBlock,
  SearchField,
} from '../../components/molecules/SellerUI.jsx';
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

  // Arriving from the shop setup tour (/seller/products?tambah=1): open the form straight away
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get('tambah') === '1') {
      openCreateModal();
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    <SellerPage
      navbar={<SellerNavbar />}
      after={
        <>
          <ConfirmModal
            isOpen={Boolean(deleteTarget)}
            onClose={cancelDeleteProduct}
            onConfirm={confirmDeleteProduct}
            title="Hapus Menu?"
            message={deleteTarget ? `Menu "${deleteTarget.name}" akan dihapus permanen dari etalase toko Anda.` : ''}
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
        </>
      }
    >
      <PageTitle
        title="Daftar Menu"
        subtitle={`Kelola menu, ketersediaan stok, dan harga ${storeName}`}
        actions={
          <>
            <PillButton onClick={fetchProducts} disabled={loading} aria-label="Segarkan daftar menu">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Segarkan</span>
            </PillButton>
            <PillButton variant="solid" onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              <span>Tambah Menu</span>
            </PillButton>
          </>
        }
      />

      <AlertBanner variant="success">{successMessage}</AlertBanner>
      <AlertBanner variant="error">{errorMessage}</AlertBanner>

      {/* Search bar row */}
      <div className="flex items-center justify-between gap-3">
        <SearchField
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Cari nama, kategori, atau bahan..."
          ariaLabel="Cari menu"
          className="max-w-md flex-1"
        />
        <Chip className="hidden sm:inline-flex">Total {filteredProducts.length} menu</Chip>
      </div>

      {loading && products.length === 0 ? (
        <LoadingBlock text="Memuat katalog menu..." />
      ) : filteredProducts.length === 0 ? (
        <EmptyBlock
          icon={<Package className="h-6 w-6" />}
          title="Menu masih kosong"
          description={
            searchQuery
              ? `Tidak ada menu yang cocok dengan pencarian "${searchQuery}".`
              : 'Belum ada menu yang didaftarkan pada etalase toko Anda.'
          }
          action={
            <PillButton variant="solid" onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              <span>Tambah Menu Pertama</span>
            </PillButton>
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
    </SellerPage>
  );
}