import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN_PESANAN_SARAN,
  buildWeeklyTodos,
  formatTodayLine,
  mergeInsights,
  pickStoreWide,
  slotHoursShort,
} from '../src/utils/dasbor.js';

const data = (validOrders, baskets = []) => ({
  heatmap: [{ day_of_week: 'Jumat', time_slot: 'Malam', order_count: validOrders }],
  baskets,
  lowProducts: [{ product_name: 'Dimsum', view_count: 4, quantity: 1 }],
  validOrders,
});
const aksi = (todos) => todos.map((t) => t.action);

test('Saran: toko tanpa pesanan tidak mendapat saran (halaman menampilkan langkah awal)', () => {
  assert.deepEqual(buildWeeklyTodos({ validOrders: 0 }), []);
});

test('Saran: di bawah ambang hanya pemberitahuan data masih sedikit', () => {
  const todos = buildWeeklyTodos(data(MIN_PESANAN_SARAN - 1));
  assert.deepEqual(aksi(todos), ['tautan']);
  assert.match(todos[0].detail, new RegExp(`Baru ${MIN_PESANAN_SARAN - 1} pesanan`));
});

test('Saran: tepat di ambang, saran jam ramai dan menu muncul', () => {
  assert.deepEqual(aksi(buildWeeklyTodos(data(MIN_PESANAN_SARAN))), ['jadwal', 'menu']);
});

test('Saran: paket combo memakai ambangnya sendiri, walau pesanan masih sedikit', () => {
  const combo = { product_a_name: 'A', product_b_name: 'B', pair_count: 3, meets_combo_threshold: true };
  assert.deepEqual(aksi(buildWeeklyTodos(data(5, [combo]))), ['tautan', 'promo']);
});

test('Baris hari ini: menyebut uang dan jumlah pesanan, atau bilang belum ada', () => {
  assert.equal(formatTodayLine({ sales: 0, orders_count: 0 }), 'Hari ini belum ada pesanan');
  assert.equal(formatTodayLine({ sales: 0, orders_count: 3 }), 'Hari ini: 3 pesanan masuk');
});

test('Muat ulang gagal: data terakhir dipertahankan hanya bila periodenya sama', () => {
  const lama = { days: '30', summary: { total_orders: 5 }, deepDive: { heatmap: [] } };
  assert.deepEqual(mergeInsights(lama, { days: '30' }), lama);
  assert.deepEqual(mergeInsights(lama, { days: '7' }), { days: '7', summary: null, deepDive: null });

  const baru = mergeInsights(lama, { days: '30', summary: { total_orders: 6 } });
  assert.equal(baru.summary.total_orders, 6);
  assert.equal(baru.deepDive, lama.deepDive);
});

test('Ringkasan seluruh toko tidak diambil dari data yang masih terfilter', () => {
  const utuh = { pending_orders: 2 };
  const terfilter = { pending_orders: 0 };
  assert.equal(pickStoreWide({ summary: utuh, summaryIsStoreWide: true, insightsSummary: null }), utuh);
  assert.equal(pickStoreWide({ summary: terfilter, summaryIsStoreWide: false, insightsSummary: utuh }), utuh);
  assert.equal(pickStoreWide({ summary: terfilter, summaryIsStoreWide: false, insightsSummary: null }), null);
});

test('Label jam sempit untuk heatmap ponsel memakai jam tanpa menit', () => {
  assert.equal(slotHoursShort('Pagi'), '06–11');
  assert.equal(slotHoursShort('Malam'), '18–23');
  assert.equal(slotHoursShort('Dini Hari'), '23–06');
});
