import React from 'react';
import { Routes, Route } from 'react-router-dom';

import LandingPage from './pages/LandingPage.jsx';
import StoreCatalog from './pages/StoreCatalog.jsx';
import OrderStatusPage from './pages/OrderStatusPage.jsx';
import LoginPage from './pages/seller/LoginPage.jsx';
import RegisterPage from './pages/seller/RegisterPage.jsx';
import DashboardPage from './pages/seller/DashboardPage.jsx';
import ProductsPage from './pages/seller/ProductsPage.jsx';
import OrdersPage from './pages/seller/OrdersPage.jsx';
import AnalyticsDeepDivePage from './pages/seller/AnalyticsDeepDivePage.jsx';

export default function App() {
  return (
    <Routes>
      {/* Landing Page */}
      <Route path="/" element={<LandingPage />} />

      {/* Seller Portal */}
      <Route path="/seller/login" element={<LoginPage />} />
      <Route path="/seller/register" element={<RegisterPage />} />
      <Route path="/seller/dashboard" element={<DashboardPage />} />
      <Route path="/seller/products" element={<ProductsPage />} />
      <Route path="/seller/orders" element={<OrdersPage />} />
      <Route path="/seller/analytics" element={<AnalyticsDeepDivePage />} />

      {/* Order Status Tracking */}
      <Route path="/order/:orderId" element={<OrderStatusPage />} />

      {/* Storefront Page (Slug-based) */}
      <Route path="/:slug" element={<StoreCatalog />} />
    </Routes>
  );
}
