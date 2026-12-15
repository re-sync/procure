import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  BarChart3,
  LogOut,
  ExternalLink,
  Home,
  ChevronDown,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import ThemeToggle from '../atoms/ThemeToggle.jsx';

// Logos in frontend/public/: dark logo for light mode, white logo for dark mode (swapped with CSS, no flash).
const LOGO_SRC = '/shoplogo.png';
const LOGO_DARK_SRC = '/shoplogowhite.png';
const body = { fontFamily: "'Inter', system-ui, sans-serif" };

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4A7C9B]';

// Page-switch animation. Each seller page renders its own navbar, so these live outside the component
// to survive the remount: where the sliding pill was, and whether the next page should pop in.
let lastIndicator = null; // { left, width } of the pill on the previous page
const EXIT_MS = 160;

// One reveal per page, the same on all four seller pages: the whole content fades and rises into place.
// Nothing inside the pages animates on its own, so there is a single smooth motion and no double pop.
const PAGE_SWITCH_CSS = `
  @keyframes seller-page-exit {
    to { opacity: 0; transform: translateY(6px); }
  }
  @keyframes seller-page-enter {
    from { opacity: 0; transform: translateY(16px); }
    to   { opacity: 1; transform: none; }
  }
  .seller-page-exit  { animation: seller-page-exit ${EXIT_MS}ms ease-in forwards; }
  .seller-page-enter { animation: seller-page-enter 420ms cubic-bezier(0.22, 1, 0.36, 1) both; will-change: opacity, transform; }
  @media (prefers-reduced-motion: reduce) {
    .seller-page-exit, .seller-page-enter { animation: none; }
  }
`;

function Logo({ className }) {
  return (
    <>
      <img src={LOGO_SRC} alt="Beranda toko" className={`${className} dark:hidden`} />
      <img src={LOGO_DARK_SRC} alt="Beranda toko" className={`${className} hidden dark:block`} />
    </>
  );
}

// Store menu: store name, storefront, back to the landing page, log out.
function AccountMenu({ storeName, storeSlug, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const item =
    'flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition hover:bg-line cursor-pointer';

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menu toko"
        className={`inline-flex h-11 items-center gap-2 rounded-full border border-line bg-card pl-1 pr-3 text-sm font-semibold text-ink transition hover:bg-line cursor-pointer ${focusRing}`}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-xs font-bold text-page">
          {storeName.charAt(0).toUpperCase()}
        </span>
        <span className="hidden max-w-[140px] truncate lg:inline">{storeName}</span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="animate-dropdown-in absolute right-0 top-14 z-40 w-60 rounded-2xl border border-line bg-card p-1.5 text-ink shadow-[0_12px_32px_-8px_rgba(28,26,23,0.35)]"
        >
          <div className="px-3 pb-2 pt-1.5">
            <p className="truncate text-sm font-semibold">{storeName}</p>
            <p className="truncate font-mono text-[11px] text-muted">/{storeSlug}</p>
          </div>
          <Link
            to={`/${storeSlug}`}
            target="_blank"
            rel="noreferrer"
            role="menuitem"
            className={item}
            onClick={() => setOpen(false)}
          >
            <ExternalLink className="h-4 w-4" />
            Lihat Etalase
          </Link>
          <Link to="/" role="menuitem" className={item} onClick={() => setOpen(false)}>
            <Home className="h-4 w-4" />
            Kembali ke Beranda
          </Link>
          <button type="button" role="menuitem" className={`${item} text-[#C85A4B]`} onClick={onLogout}>
            <LogOut className="h-4 w-4" />
            Keluar
          </button>
        </div>
      )}
    </div>
  );
}

export default function SellerNavbar() {
  const { seller, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePath, setActivePath] = useState(location.pathname);
  const navRef = useRef(null);
  const linkRefs = useRef({});
  const [pill, setPill] = useState(lastIndicator ? { ...lastIndicator, animate: false } : null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setActivePath(location.pathname);
  }, [location.pathname]);

  // Reveal the page every time one of the seller pages is entered (switching tabs, logging in, refreshing).
  // useLayoutEffect runs before the first paint, so the content never flashes before fading in.
  useLayoutEffect(() => {
    const main = document.querySelector('main');
    if (!main) return;
    // Restarting an animation on the same <main> needs a forced reflow (offsetWidth). A freshly loaded
    // page has nothing to restart, and forcing a reflow there makes the browser lay out the whole page mid-load.
    const reused = main.classList.contains('seller-page-exit') || main.classList.contains('seller-page-enter');
    main.classList.remove('seller-page-exit', 'seller-page-enter');
    if (reused) void main.offsetWidth;
    main.classList.add('seller-page-enter');
    const done = () => main.classList.remove('seller-page-enter');
    main.addEventListener('animationend', done, { once: true });
    return () => main.removeEventListener('animationend', done);
  }, [location.pathname]);

  // Measure the active link and slide the pill to it
  const measure = useCallback(
    (animate) => {
      const el = linkRefs.current[activePath];
      if (!el) {
        setPill(null);
        return;
      }
      const next = { left: el.offsetLeft, width: el.offsetWidth };
      lastIndicator = next;
      setPill({ ...next, animate });
    },
    [activePath]
  );

  useLayoutEffect(() => {
    // Wait one frame so the pill first paints at its previous spot, then glides
    const id = requestAnimationFrame(() => measure(true));
    return () => cancelAnimationFrame(id);
  }, [measure]);

  useEffect(() => {
    const onResize = () => measure(false);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [measure]);

  // Intercept in-app link clicks: slide the pill and pop the current page down, then navigate
  const goTo = (e, path) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (path === location.pathname) return;
    setActivePath(path);
    setMobileMenuOpen(false);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const main = document.querySelector('main');
    if (!main || reduce) {
      navigate(path);
      return;
    }
    main.classList.add('seller-page-exit');
    setTimeout(() => navigate(path), EXIT_MS);
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  // Log out, then go back to the landing page
  const handleLogout = async () => {
    try {
      await logout?.();
    } finally {
      navigate('/', { replace: true });
    }
  };

  const navItems = [
    { label: 'Ringkasan', path: '/seller/dashboard', icon: LayoutDashboard },
    { label: 'Daftar Menu', path: '/seller/products', icon: Package },
    { label: 'Pesanan', path: '/seller/orders', icon: ShoppingBag },
    { label: 'Analisis Penjualan', path: '/seller/analytics', icon: BarChart3 },
  ];

  const storeSlug = seller?.store?.slug || 'reseller-contoh';
  const storeName = seller?.store?.name || seller?.user?.full_name || 'Penjual';

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-page/85 text-ink backdrop-blur" style={body}>
      <style>{PAGE_SWITCH_CSS}</style>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-20 items-center justify-between gap-4">
          <div className="flex items-center gap-6 lg:gap-10">
            <Link
              to="/seller/dashboard"
              onClick={(e) => goTo(e, '/seller/dashboard')}
              aria-label="Ringkasan toko" className={`flex shrink-0 items-center rounded-lg ${focusRing}`}>
              <Logo className="h-10 w-auto" />
            </Link>

            {/* Page links as pills; the current page is filled */}
            <nav
              ref={navRef}
              className="relative hidden items-center gap-1 rounded-full border border-line bg-card p-1 md:flex"
              aria-label="Navigasi seller"
            >
              {/* Sliding pill behind the active link */}
              {pill && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-1 top-1 rounded-full bg-ink shadow-sm ${
                    pill.animate
                      ? 'transition-[left,width] duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none'
                      : ''
                  }`}
                  style={{ left: pill.left, width: pill.width }}
                />
              )}
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activePath === item.path;
                return (
                  <Link
                    key={item.path}
                    ref={(el) => (linkRefs.current[item.path] = el)}
                    to={item.path}
                    onClick={(e) => goTo(e, item.path)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative z-10 inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-sm font-semibold transition-colors duration-300 ${focusRing} ${
                      isActive ? 'text-page' : 'text-muted hover:text-ink'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className={isActive ? '' : 'hidden lg:inline'}>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <AccountMenu storeName={storeName} storeSlug={storeSlug} onLogout={handleLogout} />

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="seller-mobile-nav"
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              className={`inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card text-ink transition hover:bg-line md:hidden cursor-pointer tap-press-sm ${focusRing}`}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          id="seller-mobile-nav"
          aria-label="Menu navigasi mobile"
          className="animate-dropdown-in space-y-1 border-t border-line bg-page px-4 py-3 md:hidden"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePath === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => goTo(e, item.path)}
                className={`flex min-h-[48px] items-center gap-3 rounded-2xl px-4 text-sm font-semibold transition tap-press-sm ${
                  isActive ? 'bg-ink text-page' : 'text-ink hover:bg-card'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}