import test from 'node:test';
import assert from 'node:assert/strict';

import { formatRupiah } from '../src/utils/format.js';
import { getOrderStatusConfig, normalizePhone } from '../src/utils/checkoutValidation.js';

test('Seller Dashboard Format: Memformat nominal penjualan ke Rupiah standar', () => {
  assert.equal(formatRupiah(1500000), 'Rp 1.500.000');
  assert.equal(formatRupiah(0), 'Rp 0');
  assert.equal(formatRupiah('45000'), 'Rp 45.000');
});

test('Seller Dashboard Recharts Data: Format jam sibuk 0-23 menjadi label HH:00', () => {
  const busyHours = [
    { hour: 0, count: 2 },
    { hour: 9, count: 5 },
    { hour: 18, count: 12 },
    { hour: 23, count: 1 },
  ];

  const formatted = busyHours.map((item) => ({
    ...item,
    displayHour: `${String(item.hour).padStart(2, '0')}:00`,
  }));

  assert.equal(formatted[0].displayHour, '00:00');
  assert.equal(formatted[1].displayHour, '09:00');
  assert.equal(formatted[2].displayHour, '18:00');
  assert.equal(formatted[3].displayHour, '23:00');
});

test('Seller Dashboard Recharts Data: Format tren 7 hari YYYY-MM-DD ke DD/MM', () => {
  const trend = [
    { date: '2026-11-12', sales: 150000, orders_count: 3 },
    { date: '2026-11-18', sales: 450000, orders_count: 8 },
  ];

  const formatted = trend.map((item) => {
    const parts = item.date.split('-');
    return {
      ...item,
      displayDate: parts.length === 3 ? `${parts[2]}/${parts[1]}` : item.date,
    };
  });

  assert.equal(formatted[0].displayDate, '12/11');
  assert.equal(formatted[1].displayDate, '18/11');
});

test('Seller Orders: getOrderStatusConfig mengembalikan badge dan label yang tepat', () => {
  const menunggu = getOrderStatusConfig('MENUNGGU_KONFIRMASI');
  assert.equal(menunggu.label, 'Menunggu Konfirmasi');
  assert.match(menunggu.badgeClass, /amber/);

  const dikonfirmasi = getOrderStatusConfig('DIKONFIRMASI');
  assert.equal(dikonfirmasi.label, 'Dikonfirmasi');
  assert.match(dikonfirmasi.badgeClass, /blue/);

  const ditolak = getOrderStatusConfig('DITOLAK');
  assert.equal(ditolak.label, 'Ditolak');
  assert.match(ditolak.badgeClass, /red/);

  const selesai = getOrderStatusConfig('SELESAI');
  assert.equal(selesai.label, 'Selesai');
  assert.match(selesai.badgeClass, /emerald/);
});

test('Seller Orders: Normalisasi nomor WhatsApp pelanggan untuk link direct WA', () => {
  assert.equal(normalizePhone('081234567890'), '6281234567890');
  assert.equal(normalizePhone('+628987654321'), '628987654321');
  assert.equal(normalizePhone('628111222333'), '628111222333');
  assert.equal(normalizePhone('0812-3456-7890'), '6281234567890');
});

test('Seller Orders: Filter daftar pesanan berdasarkan status tab', () => {
  const sampleOrders = [
    { id: '1', status: 'MENUNGGU_KONFIRMASI' },
    { id: '2', status: 'DIKONFIRMASI' },
    { id: '3', status: 'SELESAI' },
    { id: '4', status: 'DITOLAK' },
  ];

  const filterTab = (orders, activeTab) => {
    if (activeTab === 'ALL') return orders;
    return orders.filter((o) => o.status === activeTab);
  };

  assert.equal(filterTab(sampleOrders, 'ALL').length, 4);
  assert.equal(filterTab(sampleOrders, 'MENUNGGU_KONFIRMASI').length, 1);
  assert.equal(filterTab(sampleOrders, 'DIKONFIRMASI').length, 1);
  assert.equal(filterTab(sampleOrders, 'SELESAI').length, 1);
  assert.equal(filterTab(sampleOrders, 'DITOLAK').length, 1);
});

test('Promo Generator: Membentuk payload promosi yang valid untuk API backend', () => {
  const storeId = 'store-uuid-123';
  const productId = 'prod-uuid-456';
  const channel = 'WHATSAPP_STATUS';
  const customNote = 'Promo Jumat Berkah';

  const payload = {
    store_id: storeId,
    product_id: productId || null,
    channel,
    custom_note: customNote.trim() || null,
  };

  assert.equal(payload.store_id, 'store-uuid-123');
  assert.equal(payload.product_id, 'prod-uuid-456');
  assert.equal(payload.channel, 'WHATSAPP_STATUS');
  assert.equal(payload.custom_note, 'Promo Jumat Berkah');

  // Toko secara umum tanpa produk spesifik
  const generalPayload = {
    store_id: storeId,
    product_id: null,
    channel: 'INSTAGRAM_CAPTION',
    custom_note: null,
  };

  assert.equal(generalPayload.product_id, null);
  assert.equal(generalPayload.channel, 'INSTAGRAM_CAPTION');
});
