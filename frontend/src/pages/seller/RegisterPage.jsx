import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Store, UserPlus, AlertCircle } from 'lucide-react';
import AlertBanner from '../../components/atoms/AlertBanner.jsx';
import FormField from '../../components/molecules/FormField.jsx';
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
    <div className="min-h-screen bg-stone-50 flex items-center justify-center p-4 py-8">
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
            <FormField
              id="reg_name"
              label="Nama Pemilik"
              type="text"
              name="full_name"
              required
              value={formData.full_name}
              onChange={handleChange}
              placeholder="Nama lengkap pemilik"
            />
            <FormField
              id="reg_phone"
              label="Nomor WhatsApp Toko"
              type="tel"
              name="phone"
              required
              value={formData.phone}
              onChange={handleChange}
              placeholder="081234567890"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField
              id="reg_email"
              label="Email Akun Toko"
              type="email"
              name="email"
              required
              value={formData.email}
              onChange={handleChange}
              placeholder="kontak@tokomu.com"
            />
            <FormField
              id="reg_pass"
              label="Kata Sandi"
              type="password"
              name="password"
              required
              minLength={6}
              value={formData.password}
              onChange={handleChange}
              placeholder="Minimal 6 karakter"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField
              id="reg_store_name"
              label="Nama Usaha / Toko"
              type="text"
              name="store_name"
              required
              value={formData.store_name}
              onChange={handleChange}
              placeholder="Contoh: Pizza Gaza"
            />
            <FormField
              id="reg_slug"
              label="Tautan Web (Slug)"
              type="text"
              name="store_slug"
              required
              value={formData.store_slug}
              onChange={handleChange}
              placeholder="pizza-gaza"
            />
          </div>

          <FormField
            id="reg_address"
            label="Alamat Dapur / Toko (Opsional)"
            as="textarea"
            name="address"
            rows={2}
            value={formData.address}
            onChange={handleChange}
            placeholder="Jalan, kelurahan, kota untuk patokan pembeli"
          />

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
  );
}
