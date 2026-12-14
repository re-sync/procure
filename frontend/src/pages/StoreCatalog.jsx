import React, { useLayoutEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShoppingCart, Search, AlertCircle, Eye, LayoutDashboard, Home } from 'lucide-react';
import { useCart, CartProvider } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStoreCatalog } from '../hooks/useStoreCatalog.js';
import { formatRupiah } from '../utils/format.js';
import { EmptyBlock, SearchField, PillButton, body, focusRing } from '../components/molecules/SellerUI.jsx';
import Navbar from '../components/organisms/Navbar.jsx';
import StoreHeader from '../components/organisms/StoreHeader.jsx';
import StoreBanner from '../components/organisms/StoreBanner.jsx';
import ProductCard from '../components/organisms/ProductCard.jsx';
import ProductDetailModal from '../components/organisms/ProductDetailModal.jsx';
import RecommendationSection from '../components/organisms/RecommendationSection.jsx';
import CartDrawer from '../components/organisms/CartDrawer.jsx';
import CheckoutModal from '../components/organisms/CheckoutModal.jsx';

const shell = 'flex min-h-screen flex-col bg-page text-ink antialiased';
const container = 'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8';

// Category filter as a pill bar; the dark pill slides to the chosen category (same feel as the seller tabs).
function CategoryPills({ categories, selected, onSelect }) {
  const refs = useRef({});
  const [pill, setPill] = useState(null);

  useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[selected];
      if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [selected, categories]);

  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div role="tablist" aria-label="Kategori menu" className="relative inline-flex gap-1 rounded-full border border-line bg-card p-1">
        {pill && (
          <span
            aria-hidden="true"
            className="absolute bottom-1 top-1 rounded-full bg-ink shadow-sm transition-[left,width] duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none"
            style={{ left: pill.left, width: pill.width }}
          />
        )}
        {categories.map((cat) => {
          const active = selected === cat;
          return (
            <button
              key={cat}
              ref={(el) => (refs.current[cat] = el)}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(cat)}
              className={`relative z-10 inline-flex h-9 items-center whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-colors duration-300 sm:text-sm cursor-pointer tap-press-sm ${focusRing} ${
                active ? 'text-page' : 'text-muted hover:text-ink'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Shown to the store owner while viewing their own storefront: links back to the seller dashboard.
function OwnerPreviewBar({ storeName }) {
  return (
    <div className="border-b border-line bg-card">
      <div className={`${container} flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs`}>
        <div className="flex items-center gap-2 text-muted">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#D4A338]/20 text-[#B58A22] dark:text-[#E3BB5C]">
            <Eye className="h-3.5 w-3.5" />
          </span>
          <span>
            <strong className="text-ink">Pratinjau Toko:</strong> Anda sedang melihat etalase {storeName} sebagai pembeli.
          </span>
        </div>
        <Link
          to="/seller/dashboard"
          className={`inline-flex h-8 items-center gap-1.5 rounded-full bg-ink px-3.5 font-semibold text-page transition hover:opacity-90 ${focusRing}`}
        >
          <LayoutDashboard className="h-3.5 w-3.5" />
          Kembali ke Dashboard
        </Link>
      </div>
    </div>
  );
}

function StoreCatalogContent({ slug, catalog }) {
  const { items, totalCount, totalAmount, addToCart } = useCart();
  const { isAuthenticated, seller } = useAuth();
  const isOwner = isAuthenticated && seller?.store?.slug === slug;

  const {
    store,
    products,
    loading,
    error,
    categories,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    filteredProducts,
    formattedWhatsAppUrl,
  } = catalog;

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const isSearching = Boolean(searchQuery.trim());

  const handleCheckoutClick = () => {
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  // Loading: soft skeleton tiles in the theme colours
  if (loading) {
    return (
      <div className={shell} style={body}>
        <Navbar onCartClick={() => setIsCartOpen(true)} />
        <main className={`${container} flex-1 py-8`}>
          <div className="skeleton-pulse mb-8 rounded-[28px] border border-line bg-card p-6 sm:p-8">
            <div className="mb-4 h-14 w-48 rounded-full bg-line" />
            <div className="h-4 w-3/4 rounded-full bg-line" />
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton-pulse h-72 rounded-[28px] border border-line bg-card" />
            ))}
          </div>
        </main>
      </div>
    );
  }

  // Store not found: friendly message with a way back to the landing page
  if (error || !store) {
    return (
      <div className={shell} style={body}>
        <Navbar onCartClick={() => setIsCartOpen(true)} />
        <main className={`${container} my-auto flex-1 py-20`}>
          <div className="mx-auto max-w-lg">
            <EmptyBlock
              icon={<AlertCircle className="h-7 w-7 text-[#C85A4B]" />}
              title={error || 'Toko tidak ditemukan'}
              action={
                <Link
                  to="/"
                  className={`inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-5 text-sm font-semibold text-page transition hover:opacity-90 ${focusRing}`}
                >
                  <Home className="h-4 w-4" />
                  Kembali ke Beranda
                </Link>
              }
            />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className={shell} style={body}>
      {isOwner && <OwnerPreviewBar storeName={store.name} />}

      <Navbar
        store={store}
        onCartClick={() => setIsCartOpen(true)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <main className={`${container} flex-1 space-y-8 py-8 pb-28 md:pb-12`}>
        <StoreHeader store={store} whatsappUrl={formattedWhatsAppUrl} />

        <StoreBanner store={store} />

        <div hidden={isSearching} className="space-y-8">
          <RecommendationSection storeId={store.id} products={products} onProductClick={setSelectedProduct} />
        </div>

        {/* Menu section: search (phones), category pills and count */}
        <section id="menu" className="scroll-mt-24 space-y-5">
          <div className="md:hidden">
            <SearchField value={searchQuery} onChange={setSearchQuery} placeholder="Cari menu..." ariaLabel="Cari menu di toko" />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CategoryPills categories={categories} selected={selectedCategory} onSelect={setSelectedCategory} />
            <p role="status" className="shrink-0 text-xs font-medium text-muted">
              Menampilkan <strong className="text-ink">{filteredProducts.length}</strong> menu
            </p>
          </div>

          {filteredProducts.length === 0 ? (
            <EmptyBlock
              icon={<Search className="h-6 w-6" />}
              title="Menu belum ditemukan"
              description={
                isSearching
                  ? `Tidak ada menu yang cocok dengan kata kunci "${searchQuery}".`
                  : 'Belum ada menu di kategori ini.'
              }
              action={
                (isSearching || selectedCategory !== 'Semua') && (
                  <PillButton
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('Semua');
                    }}
                  >
                    Tampilkan Semua Menu
                  </PillButton>
                )
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} storeId={store.id} onProductClick={setSelectedProduct} />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Small footer linking back to the platform */}
      <footer className="border-t border-line py-6 text-xs text-muted">
        <div className={`${container} flex flex-wrap items-center justify-between gap-2`}>
          <span>© {new Date().getFullYear()} {store.name}</span>
          <Link to="/" className="underline-offset-2 hover:text-ink hover:underline">
            Buat tokomu sendiri
          </Link>
        </div>
      </footer>

      {/* Phones: floating cart bar */}
      {totalCount > 0 && (
        <div className="fixed inset-x-4 bottom-4 z-40 pb-[env(safe-area-inset-bottom)] md:hidden">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className={`animate-modal-in flex min-h-[56px] w-full items-center justify-between rounded-full bg-ink py-2 pl-5 pr-2 font-semibold text-page shadow-[0_16px_32px_-12px_rgba(28,26,23,0.6)] transition cursor-pointer tap-press ${focusRing}`}
          >
            <span className="inline-flex items-center gap-2 text-sm">
              <ShoppingCart className="h-5 w-5" />
              <span>Keranjang ({totalCount})</span>
            </span>
            <span className="rounded-full bg-page/15 px-3.5 py-2 text-sm">{formatRupiah(totalAmount)}</span>
          </button>
        </div>
      )}

      <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} onCheckoutClick={handleCheckoutClick} />

      <ProductDetailModal
        isOpen={Boolean(selectedProduct)}
        onClose={() => setSelectedProduct(null)}
        product={selectedProduct}
        onAdd={addToCart}
        cartQuantity={items.find((item) => item.id === selectedProduct?.id)?.quantity ?? 0}
      />

      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        storeName={store.name}
      />
    </div>
  );
}

function StoreCatalogRoute({ slug }) {
  const catalog = useStoreCatalog(slug);
  const storeId = catalog.loading || catalog.error ? null : catalog.store?.id;
  return (
    <CartProvider key={storeId ?? 'loading'} storeId={storeId} products={catalog.products}>
      <StoreCatalogContent slug={slug} catalog={catalog} />
    </CartProvider>
  );
}

export default function StoreCatalog() {
  const { slug } = useParams();
  return <StoreCatalogRoute key={slug} slug={slug} />;
}
