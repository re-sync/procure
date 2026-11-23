import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Store, LogIn } from 'lucide-react';
import AlertBanner from '../../components/atoms/AlertBanner.jsx';
import FormField from '../../components/molecules/FormField.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const { login, loading, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/seller/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    const res = await login(email, password);
    if (res.success) {
      navigate('/seller/dashboard');
    } else {
      setError(res.error);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-stone-200 rounded-lg p-6 sm:p-8">
        <div className="text-center mb-6">
          <div className="inline-flex p-2.5 bg-amber-50 text-amber-700 rounded mb-2">
            <Store className="w-6 h-6" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-stone-900">Masuk Akun Toko</h1>
          <p className="text-xs sm:text-sm text-stone-600 mt-1">Masuk untuk mengelola menu dan pesanan pelanggan</p>
        </div>

        <AlertBanner variant="error" className="mb-4">
          {error}
        </AlertBanner>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <FormField
            id="login-email"
            label="Email Toko"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@tokomu.com"
          />
          <FormField
            id="login-pass"
            label="Kata Sandi"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[42px] flex items-center justify-center space-x-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold py-2 rounded transition disabled:opacity-50 text-sm cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{loading ? 'Memeriksa Akun...' : 'Masuk ke Dashboard'}</span>
          </button>
        </form>

        <div className="mt-5 text-center text-xs text-stone-600">
          Belum mendaftarkan toko Anda?{' '}
          <Link to="/seller/register" className="text-amber-800 font-semibold hover:underline">
            Daftar Toko Baru
          </Link>
        </div>
      </div>
    </div>
  );
}
