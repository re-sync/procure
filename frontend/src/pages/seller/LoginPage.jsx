import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, LogIn } from 'lucide-react';
import AlertBanner from '../../components/atoms/AlertBanner.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import ThemeToggle from '../../components/atoms/ThemeToggle.jsx';

// Ganti sesuai brand kamu
const BRAND_NAME = 'RE:SYNC';
const SUPPORT_EMAIL = 'support@resync.com';

// Side panel video, in frontend/public/. Same video in light and dark mode.
const PANEL_VIDEO_SRC = '/video1flower.mp4';
const display = { fontFamily: "'Inter Tight', 'Inter', sans-serif" };
const body = { fontFamily: "'Inter', system-ui, sans-serif" };

function IconInput({ id, label, icon: Icon, trailing, ...inputProps }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-ink mb-1.5">
        {label}
        {inputProps.required && <span className="text-[#C85A4B]">*</span>}
      </label>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
        <input
          id={id}
          className="w-full min-h-[42px] rounded-lg border border-line bg-page pl-9 pr-10 text-sm text-ink placeholder:text-muted outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
          {...inputProps}
        />
        {trailing && <div className="absolute right-2 top-1/2 -translate-y-1/2">{trailing}</div>}
      </div>
    </div>
  );
}

// Background video behind the whole login page. File lives at frontend/public/autoplaypagelogin.mp4
const BG_VIDEO_SRC = '/autoplaypagelogin.mp4';
const BG_POSTER_SRC = null; // optional, e.g. '/login-poster.jpg'

function PageVideo() {
  const [ok, setOk] = useState(Boolean(BG_VIDEO_SRC));
  if (!ok) return null; // missing file: the stone gradient shows instead

  return (
    <>
      <video
        className="absolute inset-0 -z-20 h-full w-full scale-110 object-cover blur-md motion-reduce:hidden"
        src={BG_VIDEO_SRC}
        poster={BG_POSTER_SRC ?? undefined}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
        onError={() => setOk(false)}
      />
      {/* Darkens the footage a little so the white card stands out */}
      <div className="absolute inset-0 -z-10 bg-stone-950/30 dark:bg-stone-950/55" />
    </>
  );
}

// Video-only side panel: one video for both themes, so toggling the theme never interrupts it.
function PanelVideo() {
  return (
    <video
      className="absolute inset-0 h-full w-full object-cover"
      src={PANEL_VIDEO_SRC}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      aria-hidden="true"
    />
  );
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="relative isolate overflow-hidden min-h-screen bg-gradient-to-br from-card via-page to-card flex items-center justify-center p-4 sm:p-6">
      <PageVideo />
      {/* Kartu utama: di tengah, ukuran terbatas */}
      <div className="animate-wall-stick flex w-full max-w-5xl rounded-2xl bg-page shadow-xl shadow-black/10 ring-1 ring-line lg:h-[640px] lg:p-2">
      {/* Kiri: form */}
      <div className="flex flex-1 flex-col px-5 py-5 sm:px-8 sm:py-6">
        <header className="flex items-center justify-end gap-4">
          <p className="text-xs text-muted">
            Belum punya toko?{' '}
            <Link to="/seller/register" className="font-semibold text-ink underline-offset-2 hover:underline">
              Daftar
            </Link>
          </p>
          <ThemeToggle />
        </header>

        <main className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-sm">
            <div className="text-center mb-6">
              <h1 className="text-xl sm:text-2xl font-medium tracking-[-0.02em] text-ink" style={display}>Masuk Akun Toko</h1>
              <p className="text-xs sm:text-sm text-muted mt-1">
                Masuk untuk mengelola menu dan pesanan pelanggan
              </p>
            </div>

            <AlertBanner variant="error" className="mb-4">
              {error}
            </AlertBanner>

            <form onSubmit={handleSubmit} className="space-y-4">
              <IconInput
                id="login-email"
                label="Email Toko"
                icon={Mail}
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@tokomu.com"
              />
              <IconInput
                id="login-pass"
                label="Kata Sandi"
                icon={Lock}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="p-1.5 rounded text-muted hover:text-ink cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[42px] flex items-center justify-center gap-2 rounded-lg bg-brand hover:bg-brand-hover text-brand-ink font-semibold text-sm transition disabled:opacity-50 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{loading ? 'Memeriksa Akun...' : 'Masuk ke Dashboard'}</span>
              </button>
            </form>
          </div>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted">
          <span>© {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.</span>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="underline-offset-2 hover:text-ink hover:underline">
            {SUPPORT_EMAIL}
          </a>
        </footer>
      </div>

      {/* Kanan: panel video, hanya di layar lg ke atas */}
      <aside className="relative hidden flex-1 overflow-hidden rounded-xl bg-stone-900 lg:block">
        <PanelVideo />
      </aside>
      </div>
    </div>
  );
}