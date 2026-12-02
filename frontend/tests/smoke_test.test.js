import test from 'node:test';
import assert from 'node:assert/strict';

// Inisialisasi Mock localStorage untuk Node environment testing
const storageMap = new Map();
const mockLocalStorage = {
  getItem: (key) => (storageMap.has(key) ? storageMap.get(key) : null),
  setItem: (key, val) => storageMap.set(key, String(val)),
  removeItem: (key) => storageMap.delete(key),
  clear: () => storageMap.clear(),
};

globalThis.window = {
  localStorage: mockLocalStorage,
};

// Import modul yang akan diuji
const { getOrCreateSessionId, resetSessionId } = await import('../src/utils/session.js');
const { apiClient, setAccessToken } = await import('../src/api/client.js');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

test('Session Tracking: getOrCreateSessionId menghasilkan UUID v4 valid', () => {
  resetSessionId();
  const sessionId = getOrCreateSessionId();

  assert.ok(sessionId, 'Session ID tidak boleh null atau kosong');
  assert.match(
    sessionId,
    UUID_REGEX,
    `Format Session ID harus UUID v4 standar, didapatkan: ${sessionId}`
  );
});

test('Session Tracking: Session ID konsisten disimpan dan diambil dari localStorage', () => {
  const firstId = getOrCreateSessionId();
  const storedId = mockLocalStorage.getItem('procura_sesi_id');
  assert.equal(storedId, firstId, 'ID di localStorage harus sama dengan nilai kembalian');

  const secondId = getOrCreateSessionId();
  assert.equal(secondId, firstId, 'Pemanggilan berulang harus menghasilkan ID yang sama');
});

test('Session Tracking: ID tidak valid di localStorage akan di-refresh dengan UUID baru', () => {
  mockLocalStorage.setItem('procura_sesi_id', 'invalid-session-string-1234');
  const refreshedId = getOrCreateSessionId();

  assert.notEqual(refreshedId, 'invalid-session-string-1234');
  assert.match(refreshedId, UUID_REGEX, 'ID baru harus berupa UUID valid');
  assert.equal(mockLocalStorage.getItem('procura_sesi_id'), refreshedId);
});

test('Session Tracking: resetSessionId menghapus kunci dari storage', () => {
  getOrCreateSessionId();
  assert.ok(mockLocalStorage.getItem('procura_sesi_id'));

  resetSessionId();
  assert.equal(mockLocalStorage.getItem('procura_sesi_id'), null);
});

test('API Client: BaseURL terkonfigurasi dengan benar ke endpoint v1', () => {
  assert.ok(apiClient.defaults.baseURL.includes('/api/v1'));
});

test('API Client Interceptor: Menyisipkan header X-Session-ID secara otomatis', async () => {
  resetSessionId();
  const expectedSessionId = getOrCreateSessionId();

  // Jalankan interceptor request handler
  const mockConfig = { headers: {} };
  const interceptor = apiClient.interceptors.request.handlers[0];
  const transformedConfig = await interceptor.fulfilled(mockConfig);

  assert.equal(
    transformedConfig.headers['X-Session-ID'],
    expectedSessionId,
    'Header X-Session-ID harus berisi session ID aktif'
  );
});

test('API Client Interceptor: Menyisipkan Bearer token dari memori', async () => {
  setAccessToken('jwt_dummy_test_token_98765');

  const mockConfig = { headers: {} };
  const interceptor = apiClient.interceptors.request.handlers[0];
  const transformedConfig = await interceptor.fulfilled(mockConfig);

  assert.equal(
    transformedConfig.headers['Authorization'],
    'Bearer jwt_dummy_test_token_98765',
    'Header Authorization harus berisi token yang tersimpan di memori'
  );
  setAccessToken(null);
});

test('API Client Interceptor: Mengabaikan token localStorage dan tidak menyisipkan Authorization jika token memori kosong', async () => {
  mockLocalStorage.setItem('procura_token', 'stale_local_storage_token');
  setAccessToken(null);

  const mockConfig = { headers: {} };
  const interceptor = apiClient.interceptors.request.handlers[0];
  const transformedConfig = await interceptor.fulfilled(mockConfig);

  assert.equal(
    transformedConfig.headers['Authorization'],
    undefined,
    'Header Authorization tidak boleh diset dari token localStorage'
  );
  mockLocalStorage.removeItem('procura_token');
});
