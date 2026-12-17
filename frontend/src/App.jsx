import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import ErrorBoundary from './components/atoms/ErrorBoundary.js';

// Buyer-facing entry pages ship in the main bundle (no extra round trip before they can render):
// the landing page is what most visitors see first, the storefront is where buyers land from shared links.
import LandingPage from './pages/LandingPage.jsx';
import StoreCatalog from './pages/StoreCatalog.jsx';

// Every other page loads on demand. Each has its own loader so the page matching the current URL
// can start downloading right away (see PRELOAD below), in parallel with the login check.
const loadOrderStatus = () => import('./pages/OrderStatusPage.jsx');
const loadLogin = () => import('./pages/seller/LoginPage.jsx');
const loadRegister = () => import('./pages/seller/RegisterPage.jsx');
const loadOnboarding = () => import('./pages/seller/OnboardingPage.jsx');
const loadShopSetup = () => import('./pages/seller/ShopSetupPage.jsx');
const loadDashboard = () => import('./pages/seller/DashboardPage.jsx');
const loadProducts = () => import('./pages/seller/ProductsPage.jsx');
const loadOrders = () => import('./pages/seller/OrdersPage.jsx');
const loadAnalytics = () => import('./pages/seller/AnalyticsDeepDivePage.jsx');
const loadVerifyEmail = () => import('./pages/VerifyEmailPage.jsx');

const OrderStatusPage = lazy(loadOrderStatus);
const LoginPage = lazy(loadLogin);
const RegisterPage = lazy(loadRegister);
const OnboardingPage = lazy(loadOnboarding);
const ShopSetupPage = lazy(loadShopSetup);
const DashboardPage = lazy(loadDashboard);
const ProductsPage = lazy(loadProducts);
const OrdersPage = lazy(loadOrders);
const AnalyticsDeepDivePage = lazy(loadAnalytics);
const VerifyEmailPage = lazy(loadVerifyEmail);

// Start downloading the code for the page in the address bar immediately. Without this, protected pages
// only begin downloading after the login check finishes (ProtectedRoute renders nothing until then).
// Calling the same import() again later reuses this download, so nothing is fetched twice.
const PRELOAD = {
  '/seller/login': loadLogin,
  '/seller/register': loadRegister,
  '/seller/onboarding': loadOnboarding,
  '/seller/setup': loadShopSetup,
  '/seller/dashboard': loadDashboard,
  '/seller/products': loadProducts,
  '/seller/orders': loadOrders,
  '/seller/analytics': loadAnalytics,
  '/verify-email': loadVerifyEmail,
};
if (typeof window !== 'undefined') {
  const path = window.location.pathname;
  if (path.startsWith('/order/')) loadOrderStatus();
  else PRELOAD[path]?.();
}

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  return isAuthenticated ? children : <Navigate to="/seller/login" replace />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-page text-sm text-muted">
            Memuat halaman...
          </div>
        }
      >
        <Routes>
          {/* Landing Page */}
          <Route path="/" element={<LandingPage />} />

          {/* Seller Portal */}
          <Route path="/seller/login" element={<LoginPage />} />
          <Route path="/seller/register" element={<RegisterPage />} />
          <Route
            path="/seller/onboarding"
            element={
              <ProtectedRoute>
                <OnboardingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/seller/setup"
            element={
              <ProtectedRoute>
                <ShopSetupPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/seller/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/seller/products"
            element={
              <ProtectedRoute>
                <ProductsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/seller/orders"
            element={
              <ProtectedRoute>
                <OrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/seller/analytics"
            element={
              <ProtectedRoute>
                <AnalyticsDeepDivePage />
              </ProtectedRoute>
            }
          />

          {/* Tautan verifikasi email (dari email Brevo) */}
          <Route path="/verify-email" element={<VerifyEmailPage />} />

          {/* Order Status Tracking */}
          <Route path="/order/:orderId" element={<OrderStatusPage />} />

          {/* Storefront Page (Slug-based) */}
          <Route path="/:slug" element={<StoreCatalog />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}