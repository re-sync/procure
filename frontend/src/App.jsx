import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import ErrorBoundary from './components/atoms/ErrorBoundary.js';

// The landing page is the first page most visitors see, so it ships in the main bundle
// (no extra round trip before the hero can render). Every other page still loads on demand.
import LandingPage from './pages/LandingPage.jsx';

const StoreCatalog = lazy(() => import('./pages/StoreCatalog.jsx'));
const OrderStatusPage = lazy(() => import('./pages/OrderStatusPage.jsx'));
const LoginPage = lazy(() => import('./pages/seller/LoginPage.jsx'));
const RegisterPage = lazy(() => import('./pages/seller/RegisterPage.jsx'));

const OnboardingPage = lazy(() => import('./pages/seller/OnboardingPage.jsx'));
const ShopSetupPage = lazy(() => import('./pages/seller/ShopSetupPage.jsx'));
const DashboardPage = lazy(() => import('./pages/seller/DashboardPage.jsx'));
const ProductsPage = lazy(() => import('./pages/seller/ProductsPage.jsx'));
const OrdersPage = lazy(() => import('./pages/seller/OrdersPage.jsx'));
const AnalyticsDeepDivePage = lazy(() => import('./pages/seller/AnalyticsDeepDivePage.jsx'));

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

          {/* Order Status Tracking */}
          <Route path="/order/:orderId" element={<OrderStatusPage />} />

          {/* Storefront Page (Slug-based) */}
          <Route path="/:slug" element={<StoreCatalog />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}