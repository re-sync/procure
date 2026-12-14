import test from 'node:test';
import assert from 'node:assert/strict';
import { formatRupiah, filterProducts, calculateCartTotals } from '../src/utils/format.js';
import { changeCartQuantity, restoreCart } from '../src/utils/cart.js';

// Sample mock data produk untuk pengujian storefront
const sampleProducts = [
  {
    id: 'prod-1',
    name: 'Pizza Margherita Klasik',
    category: 'Pizza',
    price: 65000,
    stock: 12,
    taste_profile: 'Gurih, Asin',
    main_ingredients: 'Saus Tomat San Marzano, Keju Mozzarella, Daun Basil',
    description: 'Pizza klasik Neapolitan dengan bahan segar.',
  },
  {
    id: 'prod-2',
    name: 'Spicy Pepperoni Blast',
    category: 'Pizza',
    price: 85000,
    stock: 5,
    taste_profile: 'Pedas, Gurih',
    main_ingredients: 'Daging Pepperoni Sapi, Saus Pedas Spesial, Mozzarella',
    description: 'Pizza lezat bertabur pepperoni melimpah dengan sentuhan pedas menggigit.',
  },
  {
    id: 'prod-3',
    name: 'Frozen Beef Lasagna',
    category: 'Frozen Food',
    price: 55000,
    stock: 20,
    taste_profile: 'Gurih, Creamy',
    main_ingredients: 'Daging Sapi Cincang, Saus Bechamel, Lembaran Pasta',
    description: 'Lasagna beku siap panggang.',
  },
  {
    id: 'prod-4',
    name: 'Garlic Butter Cheese Bread',
    category: 'Sides',
    price: 35000,
    stock: 8,
    taste_profile: 'Gurih, Manis',
    main_ingredients: 'Roti Panggang, Bawang Putih, Mentega, Keju Leleh',
    description: 'Roti panggang beraroma bawang putih dan keju lumer.',
  },
  {
    id: 'prod-5',
    name: 'Iced Lemon Mint Tea',
    category: 'Beverage',
    price: 20000,
    stock: 0,
    taste_profile: 'Manis, Segar',
    main_ingredients: 'Teh Hitam, Perasan Lemon Segar, Daun Mint',
    description: 'Minuman dingin penyegar dahaga.',
  },
];

// ==========================================
// 1. PENGUJIAN PEMFORMATAN RUPIAH
// ==========================================
test('Format Rupiah: Memformat angka standar ke format Rupiah Indonesia', () => {
  const result = formatRupiah(35000);
  assert.match(
    result,
    /^Rp\s*35\.000$/,
    `Format harus mengandung 'Rp 35.000', didapatkan: ${result}`
  );
});

test('Format Rupiah: Memformat angka 0 dengan benar', () => {
  const result = formatRupiah(0);
  assert.equal(result, 'Rp 0');
});

test('Format Rupiah: Menangani string numerik dan nominal jutaan', () => {
  const resultStr = formatRupiah('75000');
  assert.match(resultStr, /^Rp\s*75\.000$/);

  const resultMillion = formatRupiah(1250000);
  assert.match(resultMillion, /^Rp\s*1\.250\.000$/);
});

test('Format Rupiah: Menangani input null, undefined, atau NaN secara graceful', () => {
  assert.equal(formatRupiah(null), 'Rp 0');
  assert.equal(formatRupiah(undefined), 'Rp 0');
  assert.equal(formatRupiah('bukan_angka'), 'Rp 0');
});

// ==========================================
// 2. PENGUJIAN FILTERING PRODUK
// ==========================================
test('Product Filter: Kategori "Semua" tanpa pencarian menampilkan semua produk', () => {
  const filtered = filterProducts(sampleProducts, 'Semua', '');
  assert.equal(filtered.length, 5);
});

test('Product Filter: Menyaring produk berdasarkan kategori spesifik', () => {
  const pizzas = filterProducts(sampleProducts, 'Pizza', '');
  assert.equal(pizzas.length, 2);
  assert.ok(pizzas.every((p) => p.category === 'Pizza'));

  const frozen = filterProducts(sampleProducts, 'Frozen Food', '');
  assert.equal(frozen.length, 1);
  assert.equal(frozen[0].name, 'Frozen Beef Lasagna');
});

test('Product Filter: Kategori bersifat case-insensitive', () => {
  const sides = filterProducts(sampleProducts, 'sides', '');
  assert.equal(sides.length, 1);
  assert.equal(sides[0].id, 'prod-4');
});

test('Product Filter: Pencarian live mencocokkan nama produk', () => {
  const results = filterProducts(sampleProducts, 'Semua', 'pepperoni');
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'prod-2');
});

test('Product Filter: Pencarian live mencocokkan bahan utama (ingredients)', () => {
  const results = filterProducts(sampleProducts, 'Semua', 'mozzarella');
  assert.equal(results.length, 2);
  const ids = results.map((r) => r.id);
  assert.ok(ids.includes('prod-1'));
  assert.ok(ids.includes('prod-2'));
});

test('Product Filter: Pencarian live mencocokkan profil rasa (taste_profile)', () => {
  const results = filterProducts(sampleProducts, 'Semua', 'creamy');
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'prod-3');
});

test('Product Filter: Kombinasi filter kategori dan search query', () => {
  // Cari 'keju' di kategori 'Sides'
  const matchSides = filterProducts(sampleProducts, 'Sides', 'keju');
  assert.equal(matchSides.length, 1);
  assert.equal(matchSides[0].id, 'prod-4');

  // Cari 'keju' di kategori 'Beverage' -> harus kosong
  const noMatch = filterProducts(sampleProducts, 'Beverage', 'keju');
  assert.equal(noMatch.length, 0);
});

test('Product Filter: Mengembalikan array kosong jika tidak ada yang cocok', () => {
  const results = filterProducts(sampleProducts, 'Semua', 'kata_kunci_mustahil_ada');
  assert.equal(results.length, 0);
});

test('Product Filter: beberapa kata dapat cocok dari nama dan bahan', () => {
  const results = filterProducts(sampleProducts, 'Pizza', '  BASIL   Margherita ');
  assert.deepEqual(results.map(({ id }) => id), ['prod-1']);
});

test('Product Filter: Menangani input null atau bukan array secara aman', () => {
  assert.deepEqual(filterProducts(null), []);
  assert.deepEqual(filterProducts(undefined), []);
});

// ==========================================
// 3. PENGUJIAN PERHITUNGAN KERANJANG (CART)
// ==========================================
test('Cart Calculation: Keranjang kosong mengembalikan totalCount 0 dan totalAmount 0', () => {
  const totals = calculateCartTotals([]);
  assert.deepEqual(totals, { totalCount: 0, totalAmount: 0 });
});

test('Cart Calculation: Menghitung total kuantitas dan total harga beberapa item', () => {
  const cartItems = [
    { id: 'prod-1', name: 'Pizza Margherita', price: 65000, quantity: 2 },
    { id: 'prod-2', name: 'Pepperoni Blast', price: 85000, quantity: 1 },
    { id: 'prod-4', name: 'Garlic Bread', price: 35000, quantity: 3 },
  ];

  const totals = calculateCartTotals(cartItems);

  // Total quantity: 2 + 1 + 3 = 6
  assert.equal(totals.totalCount, 6);

  // Total amount: (65000 * 2) + (85000 * 1) + (35000 * 3) = 130000 + 85000 + 105000 = 320000
  assert.equal(totals.totalAmount, 320000);
});

test('Cart Calculation: Menangani harga berbentuk string dan item tidak lengkap', () => {
  const cartItems = [
    { id: 'p1', price: '40000', quantity: 2 },
    { id: 'p2', price: 25000, quantity: '1' },
    { id: 'p3', price: null, quantity: 1 },
  ];

  const totals = calculateCartTotals(cartItems);
  assert.equal(totals.totalCount, 4);
  assert.equal(totals.totalAmount, 105000);
});

test('Keranjang tersimpan memakai harga dan stok katalog dari toko yang sedang dibuka', () => {
  const products = [
    { id: 'pizza', name: 'Pizza', price: 65000, stock: 2 },
    { id: 'minum', name: 'Es teh', price: 8000, stock: 0 },
  ];
  const items = restoreCart([
    { id: 'pizza', price: 50000, quantity: 4 },
    { id: 'minum', price: 8000, quantity: 1 },
    { id: 'produk-toko-lain', price: 35000, quantity: 1 },
  ], products);

  assert.deepEqual(items.map(({ id, price, quantity }) => ({ id, price, quantity })), [
    { id: 'pizza', price: 65000, quantity: 2 },
  ]);
  assert.deepEqual(calculateCartTotals(items), { totalCount: 2, totalAmount: 130000 });
});

test('Tambah dan kurang jumlah langsung mengubah subtotal serta mematuhi batas stok', () => {
  const product = { id: 'pizza', name: 'Pizza', price: 45000, stock: 2 };
  let items = changeCartQuantity([], product, 1);
  items = changeCartQuantity(items, product, 1);
  assert.deepEqual(calculateCartTotals(items), { totalCount: 2, totalAmount: 90000 });
  assert.equal(changeCartQuantity(items, product, 1), items);

  items = changeCartQuantity(items, product, -1);
  assert.deepEqual(calculateCartTotals(items), { totalCount: 1, totalAmount: 45000 });
  assert.deepEqual(changeCartQuantity(items, product, -1), []);
  assert.deepEqual(changeCartQuantity([], { ...product, stock: 0 }, 1), []);
});
