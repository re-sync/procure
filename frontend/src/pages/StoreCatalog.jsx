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
} from 'lucide-react';
import apiClient from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';
import { formatRupiah, filterProducts } from '../utils/format.js';
import Navbar from '../components/Navbar.jsx';
import ProductCard from '../components/ProductCard.jsx';
import RecommendationSection from '../components/RecommendationSection.jsx';
import CartDrawer from '../components/CartDrawer.jsx';
import CheckoutModal from '../components/CheckoutModal.jsx';

export default function StoreCatalog() {
  const { slug } = useParams();
  const { totalCount, totalAmount } = useCart();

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
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Navbar onCartClick={() => setIsCartOpen(true)} />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1 animate-pulse">
          {/* Header Skeleton */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-xs border border-gray-200 mb-8">
            <div className="flex items-center space-x-4 mb-4">
              <div className="w-16 h-16 bg-gray-200 rounded-xl" />
              <div className="space-y-2">
                <div className="h-6 w-48 bg-gray-200 rounded" />
                <div className="h-4 w-32 bg-gray-200 rounded" />
              </div>
            </div>
            <div className="h-4 w-3/4 bg-gray-200 rounded" />
          </div>

          {/* Grid Skeleton */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="bg-white rounded-xl border border-gray-200 h-72 p-4">
                <div className="h-36 bg-gray-200 rounded-lg mb-4" />
                <div className="h-4 w-3/4 bg-gray-200 rounded mb-2" />
                <div className="h-4 w-1/2 bg-gray-200 rounded" />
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
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Navbar Konsumen */}
      <Navbar
        store={store}
        onCartClick={() => setIsCartOpen(true)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        {/* Header Profil Toko */}
        <section className="bg-white rounded-2xl p-6 sm:p-8 shadow-xs border border-gray-200 mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start space-x-4">
              <div className="p-3.5 bg-indigo-600 text-white rounded-2xl shadow-md shrink-0">
                <Store className="w-8 h-8 sm:w-10 sm:h-10" />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
                    {store.name}
                  </h1>
                  <span className="inline-flex items-center space-x-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold px-2 py-0.5 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Terverifikasi</span>
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-gray-500 font-mono mb-2">
                  procura.id/{store.slug}
                </p>

                {store.address && (
                  <div className="flex items-center space-x-1.5 text-xs sm:text-sm text-gray-600 mb-1">
                    <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                    <span>{store.address}</span>
                  </div>
                )}

                <p className="text-xs text-gray-500 mt-2 max-w-xl">
                  Selamat datang di etalase resmi {store.name}. Pilih menu favorit Anda dan nikmati
                  kemudahan pemesanan langsung terintegrasi.
                </p>
              </div>
            </div>

            {/* Aksi Kontak / WhatsApp */}
            {formattedWhatsAppUrl && (
              <div className="shrink-0 flex items-center space-x-3">
                <a
                  href={formattedWhatsAppUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold shadow-xs transition"
                >
                  <Phone className="w-4 h-4" />
                  <span>Chat WhatsApp</span>
                </a>
              </div>
            )}
          </div>
        </section>

        {/* AI Recommendations Section */}
        {store.id && <RecommendationSection storeId={store.id} />}

        {/* Toolbar Pencarian & Filter Kategori */}
        <div className="mb-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {/* Input Pencarian Mobile / Secondary */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari menu, rasa, atau bahan..."
                className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-2xs transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  title="Hapus pencarian"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Total Menu Count */}
            <div className="text-xs text-gray-500 font-medium">
              Menampilkan <span className="font-bold text-gray-800">{filteredProducts.length}</span>{' '}
              menu
            </div>
          </div>

          {/* Tab Kategori Menu */}
          <div className="flex items-center space-x-2 overflow-x-auto pb-1 scrollbar-none">
            {categories.map((cat) => {
              const isActive = selectedCategory.toLowerCase() === cat.toLowerCase();
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Grid Katalog Produk */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center my-6 shadow-2xs">
            <div className="w-16 h-16 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mx-auto mb-4">
              <Search className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-gray-800 mb-1">
              Tidak ada menu yang sesuai
            </h3>
            <p className="text-sm text-gray-500 max-w-sm mx-auto mb-6">
              {searchQuery
                ? `Tidak ditemukan menu yang cocok dengan kata kunci "${searchQuery}".`
                : 'Belum ada menu yang tersedia untuk kategori ini.'}
            </p>
            {(searchQuery || selectedCategory !== 'Semua') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('Semua');
                }}
                className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs px-4 py-2 rounded-lg border border-indigo-200 transition cursor-pointer"
              >
                Reset Filter & Pencarian
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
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

      {/* Floating Cart Button (Sticky di Mobile/Desktop saat ada item) */}
      {totalCount > 0 && (
        <div className="fixed bottom-6 right-6 z-40 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="flex items-center space-x-3 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3.5 rounded-2xl shadow-xl hover:shadow-indigo-300 font-bold transition active:scale-95 cursor-pointer border border-indigo-500"
          >
            <div className="relative">
              <ShoppingCart className="w-5 h-5" />
              <span className="absolute -top-2.5 -right-2.5 bg-amber-400 text-slate-900 text-[10px] font-black rounded-full h-4.5 w-4.5 flex items-center justify-center border-2 border-indigo-600 shadow-xs">
                {totalCount}
              </span>
            </div>
            <span className="text-sm hidden sm:inline">Lihat Keranjang</span>
            <span className="text-xs bg-indigo-800/80 px-2 py-1 rounded-lg font-mono">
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
