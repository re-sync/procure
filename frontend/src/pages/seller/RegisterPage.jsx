import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, Eye, EyeOff } from 'lucide-react';
import AlertBanner from '../../components/atoms/AlertBanner.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import ThemeToggle from '../../components/atoms/ThemeToggle.jsx';

const BRAND_NAME = 'RE:SYNC';
const SUPPORT_EMAIL = 'support@resync.com';

// Side panel video, in frontend/public/. Leave null to show the empty panel for now.
// Example: const PANEL_VIDEO_SRC = '/register-panel.webm';
const PANEL_VIDEO_SRC = '/video2flower.mp4'; 

// Blurred background video behind the whole page (same one as the login page).
const BG_VIDEO_SRC = '/autoplaypagelogin.mp4';

const display = { fontFamily: "'Inter Tight', 'Inter', sans-serif" };

function PageVideo() {
  const [ok, setOk] = useState(Boolean(BG_VIDEO_SRC));
  if (!ok) return null; // missing file: the gradient shows instead

  return (
    <>
      <video
        className="absolute inset-0 -z-20 h-full w-full scale-110 object-cover blur-md motion-reduce:hidden"
        src={BG_VIDEO_SRC}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
        onError={() => setOk(false)}
      />
      <div className="absolute inset-0 -z-10 bg-stone-950/30 dark:bg-stone-950/55" />
    </>
  );
}

// Video-only side panel. Empty (plain colour) until PANEL_VIDEO_SRC is set.
function PanelVideo() {
  if (!PANEL_VIDEO_SRC) return null;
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

// Themed form field (label + input or textarea). Local to this page so it follows light and dark mode
// without changing the shared FormField used elsewhere.
const inputCls =
  'w-full rounded-lg border border-line bg-page px-3 text-sm text-ink placeholder:text-muted outline-none transition ' +
  'focus:border-brand focus:ring-2 focus:ring-brand/20 ' +
  // Chrome autofill paints inputs light blue; this keeps them on the theme colours instead
  'autofill:shadow-[inset_0_0_0_1000px_rgb(var(--page))] autofill:[-webkit-text-fill-color:rgb(var(--ink))]';

function FormField({ id, label, as = 'input', trailing = null, ...props }) {
  const Tag = as;
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-ink mb-1.5">
        {label}
        {props.required && <span className="text-[#C85A4B]"> *</span>}
      </label>
      <div className="relative">
        <Tag
          id={id}
          className={`${inputCls} ${as === 'textarea' ? 'py-2.5 resize-y' : 'min-h-[42px]'} ${trailing ? 'pr-10' : ''}`}
          {...props}
        />
        {trailing && <div className="absolute right-2 top-1/2 -translate-y-1/2">{trailing}</div>}
      </div>
    </div>
  );
}

const toSlug = (str) => str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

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
  const [showPassword, setShowPassword] = useState(false);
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
      if (name === 'store_name' && (!prev.store_slug || prev.store_slug === toSlug(prev.store_name))) {
        updated.store_slug = toSlug(value);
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
      navigate('/seller/onboarding');
    } else {
      setError(res.error);
    }
  };

  return (
    <div className="relative isolate overflow-hidden min-h-screen bg-gradient-to-br from-card via-page to-card flex items-center justify-center p-4 sm:p-6">
      <PageVideo />
      {/* Kartu utama */}
      <div className="animate-wall-stick flex w-full max-w-5xl rounded-2xl bg-page shadow-xl shadow-black/10 ring-1 ring-line lg:min-h-[640px] lg:p-2">
        {/* Kiri: form */}
        <div className="flex flex-1 flex-col px-5 py-5 sm:px-8 sm:py-6">
          <header className="flex items-center justify-end gap-4">
            <p className="text-xs text-muted">
              Sudah punya toko?{' '}
              <Link to="/seller/login" className="font-semibold text-ink underline-offset-2 hover:underline">
                Masuk
              </Link>
            </p>
            <ThemeToggle />
          </header>

          <main className="flex flex-1 items-center justify-center py-8">
            <div className="w-full max-w-md">
              <div className="text-center mb-6">
                <h1 className="text-xl sm:text-2xl font-medium tracking-[-0.02em] text-ink" style={display}>
                  Daftarkan Toko Kuliner
                </h1>
                <p className="text-xs sm:text-sm text-muted mt-1">
                  Buka etalase digital untuk usaha makanan & minuman Anda
                </p>
              </div>

              <AlertBanner variant="error" className="mb-4">
                {error}
              </AlertBanner>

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
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Minimal 6 karakter"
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
                    placeholder="Contoh: Dapur Bu Ani"
                  />
                  <FormField
                    id="reg_slug"
                    label="Tautan Web (Slug)"
                    type="text"
                    name="store_slug"
                    required
                    value={formData.store_slug}
                    onChange={handleChange}
                    placeholder="dapur-bu-ani"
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
                  className="w-full min-h-[42px] mt-2 flex items-center justify-center gap-2 rounded-lg bg-brand hover:bg-brand-hover text-brand-ink font-semibold text-sm transition disabled:opacity-50 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{loading ? 'Mendaftarkan Toko...' : 'Daftar Toko Sekarang'}</span>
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
        <aside className="relative hidden flex-1 overflow-hidden rounded-xl bg-card lg:block">
          <PanelVideo />
        </aside>
      </div>
    </div>
  );
}