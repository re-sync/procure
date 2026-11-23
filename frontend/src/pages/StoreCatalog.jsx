import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Store,
  ShoppingCart,
  Search,
  X,
  MapPin,
  Phone,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  Eye,
  LayoutDashboard,
} from 'lucide-react';
import apiClient from '../api/client.js';
import { useCart, CartProvider } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatRupiah, filterProducts } from '../utils/format.js';
import Navbar from '../components/Navbar.jsx';
import ProductCard from '../components/ProductCard.jsx';
import RecommendationSection from '../components/RecommendationSection.jsx';
import CartDrawer from '../components/CartDrawer.jsx';
import CheckoutModal from '../components/CheckoutModal.jsx';

function StoreCatalogContent() {
  const { slug } = useParams();
  const { totalCount, totalAmount } = useCart();
  const { isAuthenticated, seller } = useAuth();
  const isOwner = isAuthenticated && seller?.store?.slug === slug;

  // State Data
  const [store, setStore] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // State Filter & UI
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  // Mengambil Profil Toko dan Produk Toko
  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);

    Promise.all([
      apiClient.get(`/stores/${slug}`),
      apiClient.get(`/stores/${slug}/products`),
    ])
      .then(([storeRes, productsRes]) => {
        if (!isMounted) return;
        setStore(storeRes.data);
        const prodData = productsRes.data;
        if (prodData && Array.isArray(prodData.items)) {
          setProducts(prodData.items);
        } else if (Array.isArray(prodData)) {
          setProducts(prodData);
        } else {
          setProducts([]);
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('Gagal memuat etalase toko:', err);
        setError(
          err.response?.status === 404
            ? 'Toko tidak ditemukan'
            : 'Terjadi kesalahan saat memuat etalase toko'
        );
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [slug]);

  // Ekstrak Kategori Unik dari Produk
  const categories = useMemo(() => {
    const defaultCats = ['Semua', 'Pizza', 'Frozen Food', 'Sides', 'Beverage'];
    if (!products || products.length === 0) return defaultCats;

    const dynamicCats = new Set(
      products
        .map((p) => p.category?.trim())
        .filter(Boolean)
    );

    const merged = ['Semua'];
    // Masukkan kategori dinamis yang ada di produk terlebih dahulu
    dynamicCats.forEach((cat) => {
      if (!merged.includes(cat)) merged.push(cat);
    });

    return merged;
  }, [products]);

  // Filter Produk berdasarkan Kategori dan Search Query
  const filteredProducts = useMemo(() => {
    return filterProducts(products, selectedCategory, searchQuery);
  }, [products, selectedCategory, searchQuery]);

  // Format nomor telepon untuk WhatsApp
  const formattedWhatsAppUrl = useMemo(() => {
    if (!store?.phone) return null;
    let clean = store.phone.replace(/[^0-9]/g, '');
    if (clean.startsWith('0')) {
      clean = '62' + clean.slice(1);
    }
    return `https://wa.me/${clean}`;
  }, [store?.phone]);

  const handleCheckoutClick = () => {
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  // 1. Loading Skeleton State
  if (loading) {
    return (
      <div className="min-h-screen bg-stone-50 flex flex-col">
        <Navbar onCartClick={() => setIsCartOpen(true)} />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
          {/* Header Skeleton */}
          <div className="bg-white rounded-lg p-6 sm:p-8 border border-stone-200 mb-8 skeleton-pulse">
            <div className="flex items-center space-x-4 mb-4">
              <div className="w-16 h-16 bg-stone-200 rounded" />
              <div className="space-y-2">
                <div className="h-6 w-48 bg-stone-200 rounded" />
                <div className="h-4 w-32 bg-stone-200 rounded" />
              </div>
            </div>
            <div className="h-4 w-3/4 bg-stone-200 rounded" />
          </div>

          {/* Grid Skeleton */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="bg-white rounded-lg border border-stone-200 h-72 p-4 skeleton-pulse">
                <div className="h-36 bg-stone-200 rounded mb-4" />
                <div className="h-4 w-3/4 bg-stone-200 rounded mb-2" />
                <div className="h-4 w-1/2 bg-stone-200 rounded" />
              </div>
            ))}
          </div>
        </main>
      </div>
    );
  }

  // 2. Error / Toko Tidak Ditemukan (404)
  if (error || !store) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Navbar onCartClick={() => setIsCartOpen(true)} />
        <main className="max-w-md mx-auto px-6 py-20 text-center my-auto">
          <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Toko Tidak Ditemukan</h2>
          <p className="text-gray-600 mb-8 text-sm">
            Toko dengan tautan <span className="font-mono font-semibold">/{slug}</span> tidak
            ditemukan atau sedang tidak aktif.
          </p>
          <Link
            to="/"
            className="inline-flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-lg font-semibold shadow-xs transition"
          >
            <span>Kembali ke Beranda</span>
          </Link>
        </main>
      </div>
    );
  }

  // 3. Etalase Toko Sukses Dimuat
  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      {/* Banner Pratinjau Toko khusus Pemilik */}
      {isOwner && (
        <div className="bg-amber-700 text-white px-4 py-2 text-xs font-medium sticky top-0 z-40 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Eye className="w-4 h-4 shrink-0" />
            <span>
              <strong>Pratinjau Toko:</strong> Anda sedang melihat etalase {store?.name} sebagai pembeli.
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

      {/* Navbar Konsumen */}
      <Navbar
        store={store}
        onCartClick={() => setIsCartOpen(true)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full flex-1">
        {/* Profil Toko */}
        <section className="bg-white rounded-lg p-5 sm:p-6 border border-stone-200 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start space-x-3.5">
              <div className="p-3 bg-amber-600 text-white rounded shrink-0">
                <Store className="w-6 h-6 sm:w-8 sm:h-8" />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h1 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
                    {store.name}
                  </h1>
                  <span className="inline-flex items-center space-x-1 bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-medium px-2 py-0.5 rounded">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Terverifikasi</span>
                  </span>
                </div>

                <p className="text-xs text-stone-500 font-mono mb-1.5">
                  procura.id/{store.slug}
                </p>

                {store.address && (
                  <div className="flex items-center space-x-1.5 text-xs text-stone-600 mb-1">
                    <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    <span>{store.address}</span>
                  </div>
                )}

                <p className="text-xs text-stone-600 mt-1 max-w-xl">
                  Etalase resmi {store.name}. Pilih menu yang ingin dipesan, lalu selesaikan pemesanan langsung via WhatsApp.
                </p>
              </div>
            </div>

            {/* Hubungi Penjual */}
            {formattedWhatsAppUrl && (
              <div className="shrink-0 flex items-center">
                <a
                  href={formattedWhatsAppUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded text-xs sm:text-sm font-semibold transition"
                >
                  <Phone className="w-4 h-4" />
                  <span>Chat Penjual</span>
                </a>
              </div>
            )}
          </div>
        </section>

        {/* AI Recommendations Section */}
        {store.id && <RecommendationSection storeId={store.id} />}

        {/* Toolbar & Filter Kategori */}
        <div className="mb-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama menu..."
                aria-label="Cari menu toko"
                className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-stone-200 rounded focus:outline-none focus:ring-2 focus:ring-amber-500 transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-1"
                  title="Hapus pencarian"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="text-xs text-stone-600">
              Menampilkan <span className="font-semibold text-stone-900">{filteredProducts.length}</span> menu
            </div>
          </div>

          {/* Tab Kategori */}
          <div className="flex items-center space-x-2 overflow-x-auto pb-1 scrollbar-none">
            {categories.map((cat) => {
              const isActive = selectedCategory.toLowerCase() === cat.toLowerCase();
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap transition cursor-pointer tap-press-sm ${
                    isActive
                      ? 'bg-amber-600 text-white'
                      : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Grid Produk */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white rounded-lg border border-stone-200 p-8 text-center my-4">
            <div className="w-12 h-12 bg-stone-100 text-stone-400 rounded-full flex items-center justify-center mx-auto mb-3">
              <Search className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-stone-900 mb-1">
              Menu belum ditemukan
            </h2>
            <p className="text-xs text-stone-600 max-w-sm mx-auto mb-4">
              {searchQuery
                ? `Tidak ada menu yang cocok dengan kata kunci "${searchQuery}".`
                : 'Belum ada menu di kategori ini.'}
            </p>
            {(searchQuery || selectedCategory !== 'Semua') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('Semua');
                }}
                className="bg-stone-100 hover:bg-stone-200 text-stone-800 font-medium text-xs px-3.5 py-1.5 rounded border border-stone-300 transition cursor-pointer"
              >
                Tampilkan Semua Menu
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                storeId={store.id}
              />
            ))}
          </div>
        )}
      </main>

      {/* Floating Cart Button Mobile */}
      {totalCount > 0 && (
        <div className="fixed bottom-5 right-5 z-40">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="flex items-center space-x-2.5 bg-amber-600 hover:bg-amber-700 text-white px-4 py-3 rounded-lg shadow-lg font-semibold transition active:scale-98 cursor-pointer"
          >
            <div className="relative">
              <ShoppingCart className="w-5 h-5" />
              <span className="absolute -top-2.5 -right-2.5 bg-stone-900 text-white text-[11px] font-bold rounded-full h-4.5 min-w-[18px] px-1 flex items-center justify-center border-2 border-white">
                {totalCount}
              </span>
            </div>
            <span className="text-xs sm:text-sm">Keranjang</span>
            <span className="text-xs bg-amber-800 px-2 py-0.5 rounded font-mono">
              {formatRupiah(totalAmount)}
            </span>
          </button>
        </div>
      )}

      {/* Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        onCheckoutClick={handleCheckoutClick}
      />

      {/* Checkout Modal */}
      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        storeId={store?.id}
        storeName={store?.name}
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
