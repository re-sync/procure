import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN_PESANAN_SARAN, buildWeeklyTodos, formatTodayLine } from '../src/utils/dasbor.js';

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
  assert.match(formatTodayLine({ sales: 62000, orders_count: 1 }), /^Hari ini: Rp\s?62\.000 dari 1 pesanan$/);
});
