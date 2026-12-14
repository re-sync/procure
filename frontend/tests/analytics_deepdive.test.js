import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DAYS_OF_WEEK,
  TIME_SLOTS,
  formatPercentage,
  buildHeatmapMatrix,
  findPeakSlot,
  summarizeBusyTime,
  getHeatmapCellColor,
  generateBundlePromoDraft,
} from '../src/utils/analyticsDeepDive.js';

test('Format Percentage: Memformat angka desimal ke persentase format Indonesia (koma)', () => {
  assert.equal(formatPercentage(0.225), '22,5%');
  assert.equal(formatPercentage(0.1483, 2), '14,83%');
  assert.equal(formatPercentage(0.0), '0,0%');
  assert.equal(formatPercentage(1), '100,0%');
  assert.equal(formatPercentage(null), '0,0%');
  assert.equal(formatPercentage(undefined), '0,0%');
});

test('Heatmap Matrix: Membangun matriks lengkap 7 hari x 5 time slots', () => {
  const sampleCells = [
    { day_of_week: 'Senin', time_slot: 'Pagi', order_count: 5 },
    { day_of_week: 'Senin', time_slot: 'Malam', order_count: 12 },
    { day_of_week: 'Jumat', time_slot: 'Siang', order_count: 8 },
  ];

  const matrix = buildHeatmapMatrix(sampleCells);

  // Pastikan seluruh hari ada
  for (const day of DAYS_OF_WEEK) {
    assert.ok(matrix[day]);
    for (const slot of TIME_SLOTS) {
      assert.equal(typeof matrix[day][slot], 'number');
    }
  }

  assert.equal(matrix['Senin']['Pagi'], 5);
  assert.equal(matrix['Senin']['Malam'], 12);
  assert.equal(matrix['Jumat']['Siang'], 8);
  assert.equal(matrix['Minggu']['Dini Hari'], 0);
});

test('Heatmap Peak Slot: Menemukan jam dan hari transaksi tersibuk', () => {
  const cells = [
    { day_of_week: 'Senin', time_slot: 'Pagi', order_count: 3 },
    { day_of_week: 'Sabtu', time_slot: 'Malam', order_count: 25 },
    { day_of_week: 'Minggu', time_slot: 'Siang', order_count: 18 },
  ];

  const peak = findPeakSlot(cells);
  assert.equal(peak.day_of_week, 'Sabtu');
  assert.equal(peak.time_slot, 'Malam');
  assert.equal(peak.order_count, 25);
});

test('Busy Time Summary: blok teramai dijumlahkan dari semua hari, seperti aturan saran 4', () => {
  const cells = [
    { day_of_week: 'Jumat', time_slot: 'Malam', order_count: 7 },
    { day_of_week: 'Senin', time_slot: 'Siang', order_count: 6 },
    { day_of_week: 'Selasa', time_slot: 'Siang', order_count: 6 },
    { day_of_week: 'Rabu', time_slot: 'Siang', order_count: 4 },
  ];
  const busy = summarizeBusyTime(cells);
  // Sel tertinggi Jumat Malam (7), tetapi blok teramai Siang (16 dari 23)
  assert.deepEqual(busy.topSlots, ['Siang']);
  assert.equal(busy.slotCount, 16);
  assert.equal(busy.total, 23);
  assert.equal(busy.percent, 70);
  assert.equal(busy.topDay, 'Jumat');
});

test('Busy Time Summary: seri dilaporkan, kosong mengembalikan null', () => {
  const tie = summarizeBusyTime([
    { day_of_week: 'Senin', time_slot: 'Siang', order_count: 1 },
    { day_of_week: 'Selasa', time_slot: 'Malam', order_count: 1 },
  ]);
  assert.deepEqual(tie.topSlots, ['Siang', 'Malam']);
  assert.equal(tie.topDay, null);
  assert.equal(summarizeBusyTime([]), null);
  assert.equal(summarizeBusyTime([{ day_of_week: 'Senin', time_slot: 'Pagi', order_count: 0 }]), null);
});

test('Heatmap Cell Color: Mengembalikan kelas warna proporsional terhadap maksimum', () => {
  const max = 20;

  // 0 pesanan -> abu-abu netral
  assert.match(getHeatmapCellColor(0, max), /bg-gray-50/);

  // Rendah (<25%) -> indigo tipis
  assert.match(getHeatmapCellColor(4, max), /bg-indigo-50/);

  // Sedang (25-50%) -> indigo-200
  assert.match(getHeatmapCellColor(8, max), /bg-indigo-200/);

  // Tinggi (50-75%) -> indigo-400
  assert.match(getHeatmapCellColor(12, max), /bg-indigo-400/);

  // Puncak (>75%) -> indigo-600 tebal
  assert.match(getHeatmapCellColor(18, max), /bg-indigo-600/);
});

test('Bundle Promo Draft: Menghasilkan pesan WhatsApp bundling promo yang menarik', () => {
  const basketItem = {
    product_a_name: 'Pizza Margherita',
    product_b_name: 'Es Lemon Tea',
    pair_count: 15,
  };

  const draft = generateBundlePromoDraft(basketItem, 'Kedai Pizza Gaza');

  assert.match(draft, /Kedai Pizza Gaza/);
  assert.match(draft, /Pizza Margherita/);
  assert.match(draft, /Es Lemon Tea/);
  // Penjual tidak memilih diskon, jadi teksnya tidak boleh menjanjikan hemat
  assert.doesNotMatch(draft, /hemat|diskon|%/i);
  assert.match(draft, /15x/);
});
