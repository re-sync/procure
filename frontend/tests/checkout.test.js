import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validatePhone,
  normalizePhone,
  validateCheckoutForm,
  buildOrderPayload,
  getOrderStatusConfig,
} from '../src/utils/checkoutValidation.js';

// ==========================================
// 1. PENGUJIAN VALIDASI NOMOR TELEPON INDONESIA
// ==========================================
test('Phone Validation: Menerima format standar 08xx', () => {
  assert.equal(validatePhone('08123456789'), true);
  assert.equal(validatePhone('0812345678'), true); // 10 digit
  assert.equal(validatePhone('081234567890123'), true); // 15 digit
});

test('Phone Validation: Menerima format internasional +628xx dan 628xx', () => {
  assert.equal(validatePhone('+6281234567890'), true);
  assert.equal(validatePhone('6281234567890'), true);
});

test('Phone Validation: Menerima nomor dengan spasi, tanda strip, atau titik', () => {
  assert.equal(validatePhone('0812-3456-7890'), true);
  assert.equal(validatePhone('+62 812 3456 7890'), true);
  assert.equal(validatePhone('62812.3456.7890'), true);
});

test('Phone Validation: Menolak nomor tanpa awalan 08, 628, atau +628', () => {
  assert.equal(validatePhone('0215556667'), false); // Telepon rumah/kantor
  assert.equal(validatePhone('0711123456'), false);
  assert.equal(validatePhone('+14155552671'), false); // Nomor AS
  assert.equal(validatePhone('1234567890'), false);
});

test('Phone Validation: Menolak nomor terlalu pendek atau terlalu panjang', () => {
  assert.equal(validatePhone('08123456'), false); // < 10 digit
  assert.equal(validatePhone('081234567890123456'), false); // > 15 digit
});

test('Phone Validation: Menolak input kosong, null, undefined, atau teks non-numerik', () => {
  assert.equal(validatePhone(''), false);
  assert.equal(validatePhone(null), false);
  assert.equal(validatePhone(undefined), false);
  assert.equal(validatePhone('08123abc456'), false);
  assert.equal(validatePhone('bukan_nomor'), false);
});

// ==========================================
// 2. PENGUJIAN NORMALISASI NOMOR TELEPON UNTUK WHATSAPP
// ==========================================
test('Phone Normalization: Mengubah awalan 08 menjadi 628', () => {
  assert.equal(normalizePhone('081234567890'), '6281234567890');
});

test('Phone Normalization: Menghapus tanda + pada +628', () => {
  assert.equal(normalizePhone('+6281234567890'), '6281234567890');
});

test('Phone Normalization: Mempertahankan awalan 628 yang sudah sesuai', () => {
  assert.equal(normalizePhone('6281234567890'), '6281234567890');
});

test('Phone Normalization: Membersihkan spasi, tanda strip, dan titik', () => {
  assert.equal(normalizePhone('0812-3456-7890'), '6281234567890');
  assert.equal(normalizePhone('+62 812 3456 7890'), '6281234567890');
  assert.equal(normalizePhone('62812.3456.7890'), '6281234567890');
});

// ==========================================
// 3. PENGUJIAN VALIDASI FORM CHECKOUT
// ==========================================
test('Form Validation: Data lengkap dan valid mengembalikan isValid true', () => {
  const result = validateCheckoutForm({
    customer_name: 'Budi Santoso',
    customer_phone: '081234567890',
    customer_address: 'Jl. Merdeka No. 10, Jakarta Pusat',
  });
  assert.equal(result.isValid, true);
  assert.deepEqual(result.errors, {});
});

test('Form Validation: Mendeteksi nama terlalu pendek (< 2 karakter)', () => {
  const result = validateCheckoutForm({
    customer_name: 'A',
    customer_phone: '081234567890',
    customer_address: 'Jl. Merdeka No. 10, Jakarta Pusat',
  });
  assert.equal(result.isValid, false);
  assert.ok(result.errors.customer_name);
});

test('Form Validation: Mendeteksi nomor WhatsApp tidak valid', () => {
  const result = validateCheckoutForm({
    customer_name: 'Budi Santoso',
    customer_phone: '021123456',
    customer_address: 'Jl. Merdeka No. 10, Jakarta Pusat',
  });
  assert.equal(result.isValid, false);
  assert.ok(result.errors.customer_phone);
});

test('Form Validation: Mendeteksi alamat terlalu pendek (< 5 karakter)', () => {
  const result = validateCheckoutForm({
    customer_name: 'Budi Santoso',
    customer_phone: '081234567890',
    customer_address: 'Kos',
  });
  assert.equal(result.isValid, false);
  assert.ok(result.errors.customer_address);
});

test('Form Validation: Mengumpulkan semua error sekaligus jika form kosong', () => {
  const result = validateCheckoutForm({});
  assert.equal(result.isValid, false);
  assert.ok(result.errors.customer_name);
  assert.ok(result.errors.customer_phone);
  assert.ok(result.errors.customer_address);
});

// ==========================================
// 4. PENGUJIAN PEMBENTUKAN PAYLOAD ORDER (buildOrderPayload)
// ==========================================
test('Payload Builder: Membentuk payload yang sesuai dengan kontrak API backend', () => {
  const storeId = 'store-uuid-123';
  const formData = {
    customer_name: '  Siti Nurhaliza  ',
    customer_phone: '0819-8765-4321',
    customer_address: '  Jl. Melati No. 5, Bandung  ',
    customer_note: 'Tolong sambalnya dipisah ya',
  };
  const items = [
    { id: 'prod-1', name: 'Pizza Margherita', price: 65000, quantity: 2 },
    { product_id: 'prod-2', name: 'Es Teh Manis', price: 10000, quantity: 1 },
  ];

  const payload = buildOrderPayload({ storeId, formData, items });

  assert.equal(payload.store_id, 'store-uuid-123');
  assert.equal(payload.customer_name, 'Siti Nurhaliza');
  assert.equal(payload.customer_phone, '6281987654321');
  assert.equal(payload.customer_address, 'Jl. Melati No. 5, Bandung');
  assert.equal(payload.notes, 'Tolong sambalnya dipisah ya');
  assert.deepEqual(payload.items, [
    { product_id: 'prod-1', quantity: 2 },
    { product_id: 'prod-2', quantity: 1 },
  ]);
});

test('Payload Builder: Menangani catatan pesanan opsional saat kosong', () => {
  const payload = buildOrderPayload({
    storeId: 'store-1',
    formData: {
      customer_name: 'Budi',
      customer_phone: '081234567890',
      customer_address: 'Jl. Sudirman',
      customer_note: '',
    },
    items: [{ id: 'prod-1', quantity: 1 }],
  });

  assert.equal(payload.notes, undefined);
  assert.equal(payload.items.length, 1);
  assert.equal(payload.items[0].product_id, 'prod-1');
});

// ==========================================
// 5. PENGUJIAN KONFIGURASI STATUS PESANAN (getOrderStatusConfig)
// ==========================================
test('Order Status Config: Menghasilkan konfigurasi warna yang tepat untuk setiap status', () => {
  const pending = getOrderStatusConfig('MENUNGGU_KONFIRMASI');
  assert.equal(pending.color, 'amber');
  assert.equal(pending.label, 'Menunggu Konfirmasi');

  const confirmed = getOrderStatusConfig('DIKONFIRMASI');
  assert.equal(confirmed.color, 'blue');
  assert.equal(confirmed.label, 'Dikonfirmasi');

  const rejected = getOrderStatusConfig('DITOLAK');
  assert.equal(rejected.color, 'red');
  assert.equal(rejected.label, 'Ditolak');

  const completed = getOrderStatusConfig('SELESAI');
  assert.equal(completed.color, 'emerald');
  assert.equal(completed.label, 'Selesai');
});

test('Order Status Config: Menangani status tidak dikenal atau status custom secara aman', () => {
  const unknown = getOrderStatusConfig('CUSTOM_STATUS');
  assert.equal(unknown.color, 'gray');
  assert.equal(unknown.label, 'CUSTOM_STATUS');

  const empty = getOrderStatusConfig('');
  assert.equal(empty.color, 'gray');
  assert.equal(empty.label, 'Diproses');
});

