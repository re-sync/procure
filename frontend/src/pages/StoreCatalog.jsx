import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShoppingCart, Search, AlertCircle, Eye, LayoutDashboard } from 'lucide-react';
import { useCart, CartProvider } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStoreCatalog } from '../hooks/useStoreCatalog.js';
import { formatRupiah } from '../utils/format.js';
import EmptyState from '../components/molecules/EmptyState.jsx';
import SearchInput from '../components/molecules/SearchInput.jsx';
import Navbar from '../components/organisms/Navbar.jsx';
import StoreHeader from '../components/organisms/StoreHeader.jsx';
import ProductCard from '../components/organisms/ProductCard.jsx';
import RecommendationSection from '../components/organisms/RecommendationSection.jsx';
import CartDrawer from '../components/organisms/CartDrawer.jsx';
import CheckoutModal from '../components/organisms/CheckoutModal.jsx';

function StoreCatalogContent() {
  const { slug } = useParams();
  const { totalCount, totalAmount } = useCart();
  const { isAuthenticated, seller } = useAuth();
  const isOwner = isAuthenticated && seller?.store?.slug === slug;

  const {
    store,
    loading,
    error,
    categories,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    filteredProducts,
    formattedWhatsAppUrl,
  } = useStoreCatalog(slug);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  const handleCheckoutClick = () => {
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-stone-50 flex flex-col">
        <Navbar onCartClick={() => setIsCartOpen(true)} />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
          <div className="bg-white rounded-lg p-6 sm:p-8 border border-stone-200 mb-8 skeleton-pulse">
            <div className="h-16 w-48 bg-stone-200 rounded mb-4" />
            <div className="h-4 w-3/4 bg-stone-200 rounded" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white rounded-lg border border-stone-200 h-64 p-4 skeleton-pulse" />
            ))}
          </div>
        </main>
      </div>
    );
  }

  if (error || !store) {
    return (
      <div className="min-h-screen bg-stone-50 flex flex-col">
        <Navbar onCartClick={() => setIsCartOpen(true)} />
        <main className="max-w-md mx-auto px-6 py-20 my-auto">
          <EmptyState
            icon={<AlertCircle className="w-7 h-7 text-red-600" />}
            title="Toko Tidak Ditemukan"
            description={`Toko dengan tautan /${slug} tidak ditemukan atau sedang tidak aktif.`}
            action={
              <Link
                to="/"
                className="inline-flex items-center bg-amber-600 hover:bg-amber-700 text-white px-5 py-2.5 rounded-lg text-sm font-semibold transition"
              >
                Kembali ke Beranda
              </Link>
            }
          />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      {isOwner && (
        <div className="bg-amber-700 text-white px-4 py-2 text-xs font-medium flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <Eye className="w-4 h-4 shrink-0" />
            <span>
              <strong>Pratinjau Toko:</strong> Anda sedang melihat etalase {store.name} sebagai
              pembeli.
            </span>
          </div>
          <Link
            to="/seller/dashboard"
            className="inline-flex items-center space-x-1.5 bg-white text-stone-900 hover:bg-stone-100 px-2.5 py-1 rounded font-semibold text-xs transition shrink-0 ml-2"
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>Kembali ke Dashboard</span>
          </Link>
        </div>
      )}

      <Navbar
        store={store}
        onCartClick={() => setIsCartOpen(true)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-8 w-full flex-1">
        <StoreHeader store={store} whatsappUrl={formattedWhatsAppUrl} />

        <RecommendationSection storeId={store.id} />

        <div className="mb-4 md:hidden">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Cari menu..."
            ariaLabel="Cari menu di toko"
            clearAriaLabel="Hapus pencarian"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[40px] sm:min-h-0 px-3.5 py-1.5 rounded text-xs sm:text-sm font-medium transition whitespace-nowrap cursor-pointer tap-press-sm ${
                    active
                      ? 'bg-amber-600 text-white font-semibold'
                      : 'bg-white text-stone-700 hover:bg-stone-100 border border-stone-200'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-stone-500 font-medium shrink-0">
            Menampilkan <strong className="text-stone-800">{filteredProducts.length}</strong> menu
          </p>
        </div>

        {filteredProducts.length === 0 ? (
          <EmptyState
            icon={<Search className="w-6 h-6" />}
            title="Menu belum ditemukan"
            description={
              searchQuery
                ? `Tidak ada menu yang cocok dengan kata kunci "${searchQuery}".`
                : 'Belum ada menu di kategori ini.'
            }
            action={
              (searchQuery || selectedCategory !== 'Semua') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('Semua');
                  }}
                  className="bg-stone-100 hover:bg-stone-200 text-stone-800 font-medium text-xs px-3.5 py-1.5 rounded border border-stone-300 transition cursor-pointer"
                >
                  Tampilkan Semua Menu
                </button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} storeId={store.id} />
            ))}
          </div>
        )}
      </main>

      {totalCount > 0 && (
        <div className="fixed bottom-4 inset-x-4 z-40 md:hidden pb-[env(safe-area-inset-bottom)]">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="w-full min-h-[48px] flex items-center justify-between bg-amber-600 hover:bg-amber-700 text-white px-4 py-3 rounded-xl shadow-lg font-semibold transition cursor-pointer tap-press"
          >
            <span className="inline-flex items-center space-x-2 text-sm">
              <ShoppingCart className="w-5 h-5" />
              <span>Keranjang ({totalCount})</span>
            </span>
            <span className="text-xs bg-amber-800 px-2.5 py-1 rounded font-mono">
              {formatRupiah(totalAmount)}
            </span>
          </button>
        </div>
      )}

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        onCheckoutClick={handleCheckoutClick}
      />

      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        storeId={store.id}
        storeName={store.name}
      />
    </div>
  );
}

export default function StoreCatalog() {
  return (
    <CartProvider>
      <StoreCatalogContent />
    </CartProvider>
  );
}
