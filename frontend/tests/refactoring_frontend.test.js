import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import axios from 'axios';

const storageMap = new Map();
const mockLocalStorage = {
  getItem: (key) => (storageMap.has(key) ? storageMap.get(key) : null),
  setItem: (key, val) => storageMap.set(key, String(val)),
  removeItem: (key) => storageMap.delete(key),
  clear: () => storageMap.clear(),
};

globalThis.window = {
  localStorage: mockLocalStorage,
  location: { pathname: '/seller/dashboard', href: 'http://localhost:5173/seller/dashboard' },
};

const { apiClient, getAccessToken, setAccessToken } = await import('../src/api/client.js');

test('API Client Response Interceptor: failed cookie refresh clears the in-memory token and redirects', async () => {
  setAccessToken('expired_token_123');
  globalThis.window.location = {
    pathname: '/seller/dashboard',
    href: 'http://localhost:5173/seller/dashboard',
  };

  const responseHandlers = apiClient.interceptors.response.handlers;
  assert.ok(responseHandlers.length > 0, 'Response interceptor must be registered');

  const rejected = responseHandlers[0].rejected;
  const originalAxiosPost = axios.post;
  axios.post = async () => Promise.reject({ response: { status: 401 } });

  try {
    await assert.rejects(
      () => rejected({ response: { status: 401 }, config: { url: '/products', headers: {} } }),
      (err) => err.response?.status === 401
    );
  } finally {
    axios.post = originalAxiosPost;
  }

  assert.equal(getAccessToken(), null);
  assert.equal(globalThis.window.location.href, '/seller/login');
});

test('API Client Response Interceptor: 401 on /auth/login does not redirect', async () => {
  setAccessToken('some_token');
  globalThis.window.location = {
    pathname: '/seller/login',
    href: 'http://localhost:5173/seller/login',
  };

  const rejected = apiClient.interceptors.response.handlers[0].rejected;
  await assert.rejects(
    () => rejected({ response: { status: 401 }, config: { url: '/auth/login' } }),
    (err) => err.response?.status === 401
  );

  assert.equal(globalThis.window.location.href, 'http://localhost:5173/seller/login');
});

test('ErrorBoundary: getDerivedStateFromError sets hasError true', async () => {
  const mod = await import('../src/components/atoms/ErrorBoundary.js');
  const ErrorBoundary = mod.default;
  assert.equal(typeof ErrorBoundary.getDerivedStateFromError, 'function');
  const state = ErrorBoundary.getDerivedStateFromError(new Error('boom'));
  assert.equal(state.hasError, true);
});

test('Atomic structure: atoms, molecules, organisms and ProductFormModal extracted', () => {
  const srcDir = path.resolve(import.meta.dirname, '../src');
  assert.ok(fs.existsSync(path.join(srcDir, 'components/atoms/AlertBanner.jsx')));
  assert.ok(fs.existsSync(path.join(srcDir, 'components/atoms/Badge.jsx')));
  assert.ok(fs.existsSync(path.join(srcDir, 'components/atoms/Button.jsx')));
  assert.ok(fs.existsSync(path.join(srcDir, 'components/atoms/ErrorBoundary.js')));
  assert.ok(fs.existsSync(path.join(srcDir, 'components/molecules/ConfirmModal.jsx')));
  assert.ok(fs.existsSync(path.join(srcDir, 'components/molecules/EmptyState.jsx')));
  assert.ok(fs.existsSync(path.join(srcDir, 'components/molecules/FormField.jsx')));
  assert.ok(fs.existsSync(path.join(srcDir, 'components/molecules/ModalShell.jsx')));
  assert.ok(fs.existsSync(path.join(srcDir, 'components/molecules/PageHeader.jsx')));
  assert.ok(fs.existsSync(path.join(srcDir, 'components/molecules/SearchInput.jsx')));
  assert.ok(fs.existsSync(path.join(srcDir, 'components/organisms/OrderCard.jsx')));
  assert.ok(fs.existsSync(path.join(srcDir, 'components/organisms/ProductFormModal.jsx')));
  assert.ok(fs.existsSync(path.join(srcDir, 'components/organisms/SellerProductList.jsx')));
  assert.ok(fs.existsSync(path.join(srcDir, 'components/organisms/StoreHeader.jsx')));
  assert.ok(fs.existsSync(path.join(srcDir, 'hooks/useModalBehavior.js')));
  assert.ok(fs.existsSync(path.join(srcDir, 'hooks/useStoreCatalog.js')));
  assert.ok(fs.existsSync(path.join(srcDir, 'hooks/useSellerProducts.js')));
  assert.ok(fs.existsSync(path.join(srcDir, 'hooks/useSellerOrders.js')));
  assert.ok(fs.existsSync(path.join(srcDir, 'hooks/useSellerDashboard.js')));
  assert.ok(fs.existsSync(path.join(srcDir, 'hooks/useAnalyticsDeepDive.js')));
  assert.ok(fs.existsSync(path.join(srcDir, 'hooks/useOrderStatus.js')));
  assert.ok(fs.existsSync(path.join(srcDir, 'hooks/useProductForm.js')));
  assert.ok(fs.existsSync(path.join(srcDir, 'hooks/useCheckoutForm.js')));
  assert.ok(fs.existsSync(path.join(srcDir, 'hooks/usePromotionGenerator.js')));

  const productsPageSrc = fs.readFileSync(path.join(srcDir, 'pages/seller/ProductsPage.jsx'), 'utf8');
  assert.ok(productsPageSrc.includes('ProductFormModal'));
  assert.ok(!productsPageSrc.includes('id="product-form-title"'));
});
