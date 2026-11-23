import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Store, UserPlus, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    full_name: '',
    phone: '',
    store_name: '',
    store_slug: '',
    address: '',
  });

  const [error, setError] = useState(null);
  const { register, loading, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/seller/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const updated = { ...prev, [name]: value };
      // Auto-generate slug from store_name if store_slug hasn't been manually diverged
      if (name === 'store_name' && (!prev.store_slug || prev.store_slug === prev.store_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''))) {
        updated.store_slug = value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      }
      return updated;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (formData.password.length < 6) {
      setError('Kata sandi minimal 6 karakter');
      return;
    }

    const res = await register(formData);
    if (res.success) {
      navigate('/seller/dashboard');
    } else {
      setError(res.error);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <header className="bg-white border-b border-stone-200 px-4 sm:px-6 py-3 flex items-center justify-between">
        <Link to="/" className="flex items-center space-x-2 text-stone-900 font-bold text-sm">
          <span className="p-1.5 bg-amber-600 text-white rounded">
            <Store className="w-4 h-4" />
          </span>
          <span>Procura</span>
        </Link>
        <Link to="/" className="text-xs font-medium text-stone-600 hover:text-stone-900">
          ← Kembali ke Beranda
        </Link>
      </header>
      <div className="flex-1 flex items-center justify-center p-4 py-8">
        <div className="max-w-lg w-full bg-white border border-stone-200 rounded-lg p-6 sm:p-8">
        <div className="text-center mb-6">
          <div className="inline-flex p-2.5 bg-amber-50 text-amber-700 rounded mb-2">
            <Store className="w-6 h-6" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-stone-900">Daftarkan Toko Kuliner</h1>
          <p className="text-xs sm:text-sm text-stone-600 mt-1">Buka etalase digital untuk usaha makanan & minuman Anda</p>
        </div>

        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-800 p-3 rounded text-xs sm:text-sm flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="reg_name" className="block text-xs font-semibold text-stone-800 mb-1">Nama Pemilik</label>
              <input
                id="reg_name"
                type="text"
                name="full_name"
                required
                value={formData.full_name}
                onChange={handleChange}
                placeholder="Nama lengkap pemilik"
                className="w-full px-3 py-2 border border-stone-300 rounded text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="reg_phone" className="block text-xs font-semibold text-stone-800 mb-1">Nomor WhatsApp Toko</label>
              <input
                id="reg_phone"
                type="tel"
                name="phone"
                required
                value={formData.phone}
                onChange={handleChange}
                placeholder="081234567890"
                className="w-full px-3 py-2 border border-stone-300 rounded text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="reg_email" className="block text-xs font-semibold text-stone-800 mb-1">Email Akun Toko</label>
              <input
                id="reg_email"
                type="email"
                name="email"
                required
                value={formData.email}
                onChange={handleChange}
                placeholder="kontak@tokomu.com"
                className="w-full px-3 py-2 border border-stone-300 rounded text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="reg_pass" className="block text-xs font-semibold text-stone-800 mb-1">Kata Sandi</label>
              <input
                id="reg_pass"
                type="password"
                name="password"
                required
                minLength={6}
                value={formData.password}
                onChange={handleChange}
                placeholder="Minimal 6 karakter"
                className="w-full px-3 py-2 border border-stone-300 rounded text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="reg_store_name" className="block text-xs font-semibold text-stone-800 mb-1">Nama Usaha / Toko</label>
              <input
                id="reg_store_name"
                type="text"
                name="store_name"
                required
                value={formData.store_name}
                onChange={handleChange}
                placeholder="Contoh: Pizza Gaza"
                className="w-full px-3 py-2 border border-stone-300 rounded text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="reg_slug" className="block text-xs font-semibold text-stone-800 mb-1">Tautan Web (Slug)</label>
              <input
                id="reg_slug"
                type="text"
                name="store_slug"
                required
                value={formData.store_slug}
                onChange={handleChange}
                placeholder="pizza-gaza"
                className="w-full px-3 py-2 border border-stone-300 rounded text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg_address" className="block text-xs font-semibold text-stone-800 mb-1">Alamat Dapur / Toko (Opsional)</label>
            <textarea
              id="reg_address"
              name="address"
              rows={2}
              value={formData.address}
              onChange={handleChange}
              placeholder="Jalan, kelurahan, kota untuk patokan pembeli"
              className="w-full px-3 py-2 border border-stone-300 rounded text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[42px] flex items-center justify-center space-x-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold py-2 rounded transition disabled:opacity-50 mt-2 text-sm cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{loading ? 'Mendaftarkan Toko...' : 'Daftar Toko Sekarang'}</span>
          </button>
        </form>

        <div className="mt-5 text-center text-xs text-stone-600">
          Sudah memiliki akun toko?{' '}
          <Link to="/seller/login" className="text-amber-800 font-semibold hover:underline">
            Masuk di sini
          </Link>
        </div>
        </div>
      </div>
    </div>
  );
}
