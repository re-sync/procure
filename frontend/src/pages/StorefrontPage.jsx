import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { Store, ShoppingCart, ArrowLeft, PlusCircle } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';

export default function StorefrontPage() {
  const { slug } = useParams();
  const { items, totalCount, totalAmount, addToCart, clearCart } = useCart();

  const handleAddSampleProduct = () => {
    addToCart(
      {
        id: 'sample-prod-' + Math.floor(Math.random() * 1000),
        name: `Pizza Spesial ${slug}`,
        price: 75000,
        image_url: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=300',
        max_stock: 10,
      },
      `store-${slug}`
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10 shadow-sm">
        <div className="flex items-center space-x-3">
          <Link to="/" className="text-gray-500 hover:text-gray-800 transition">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex items-center space-x-2">
            <Store className="w-5 h-5 text-indigo-600" />
            <h1 className="text-xl font-bold text-gray-900 capitalize">
              Toko: <span className="text-indigo-600 font-mono">/{slug}</span>
            </h1>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 bg-indigo-50 border border-indigo-100 px-3 py-1.5 rounded-lg text-indigo-800">
            <ShoppingCart className="w-5 h-5" />
            <span className="font-semibold text-sm">{totalCount} item</span>
            <span className="text-xs text-indigo-500">
              (Rp {totalAmount.toLocaleString('id-ID')})
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12 flex-1 w-full">
        <div className="bg-white border border-gray-200 rounded-xl p-8 shadow-sm text-center">
          <div className="inline-block p-4 bg-indigo-50 rounded-full text-indigo-600 mb-4">
            <Store className="w-10 h-10" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Etalase Toko: <span className="text-indigo-600">{slug}</span>
          </h2>
          <p className="text-gray-600 max-w-md mx-auto mb-8">
            Halaman etalase lengkap untuk toko ini akan diimplementasikan pada Task 11.
            Session tracking dan keranjang belanja saat ini sudah aktif.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={handleAddSampleProduct}
              className="inline-flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-lg font-medium shadow-sm transition"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Simulasi Tambah ke Keranjang</span>
            </button>

            {items.length > 0 && (
              <button
                onClick={clearCart}
                className="inline-flex items-center space-x-2 bg-red-50 hover:bg-red-100 text-red-700 px-4 py-2.5 rounded-lg font-medium border border-red-200 transition"
              >
                <span>Kosongkan Keranjang</span>
              </button>
            )}
          </div>
        </div>

        {items.length > 0 && (
          <div className="mt-8 bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
            <h3 className="font-bold text-gray-800 mb-4 flex items-center justify-between">
              <span>Isi Keranjang Belanja</span>
              <span className="text-sm font-normal text-gray-500">{items.length} varian</span>
            </h3>
            <ul className="divide-y divide-gray-100">
              {items.map((item) => (
                <li key={item.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{item.name}</p>
                    <p className="text-sm text-gray-500">
                      Rp {Number(item.price).toLocaleString('id-ID')} &times; {item.quantity}
                    </p>
                  </div>
                  <div className="font-bold text-gray-900">
                    Rp {(Number(item.price) * item.quantity).toLocaleString('id-ID')}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}
