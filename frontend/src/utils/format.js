/**
 * Helper pemformatan dan filtering untuk storefront Procura
 */

/**
 * Format angka ke format mata uang Rupiah (contoh: Rp 35.000)
 * @param {number|string} amount
 * @returns {string}
 */
export function formatRupiah(amount) {
  const num = Number(amount);
  if (isNaN(num)) return 'Rp 0';
  return `Rp ${Math.round(num).toLocaleString('id-ID')}`;
}

/**
 * Filter daftar produk berdasarkan kategori dan kata kunci pencarian
 * @param {Array} products
 * @param {string} category
 * @param {string} searchQuery
 * @returns {Array}
 */
export function filterProducts(products = [], category = 'Semua', searchQuery = '') {
  if (!Array.isArray(products)) return [];

  const cleanCategory = (category || 'Semua').trim().toLowerCase();
  const cleanQuery = (searchQuery || '').trim().toLowerCase();

  return products.filter((product) => {
    // 1. Filter Kategori
    const matchesCategory =
      cleanCategory === 'semua' ||
      (product.category && product.category.trim().toLowerCase() === cleanCategory);

    if (!matchesCategory) return false;

    // 2. Filter Search query (nama, bahan utama, deskripsi, atau taste profile)
    if (!cleanQuery) return true;

    const nameMatch = product.name?.toLowerCase().includes(cleanQuery);
    const descMatch = product.description?.toLowerCase().includes(cleanQuery);
    const ingredientsMatch = product.main_ingredients?.toLowerCase().includes(cleanQuery);
    const tasteMatch = product.taste_profile?.toLowerCase().includes(cleanQuery);

    return Boolean(nameMatch || descMatch || ingredientsMatch || tasteMatch);
  });
}

/**
 * Hitung total kuantitas dan total harga dari daftar item keranjang
 * @param {Array} items
 * @returns {{ totalCount: number, totalAmount: number }}
 */
export function calculateCartTotals(items = []) {
  if (!Array.isArray(items)) return { totalCount: 0, totalAmount: 0 };

  return items.reduce(
    (acc, item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.price) || 0;
      acc.totalCount += qty;
      acc.totalAmount += price * qty;
      return acc;
    },
    { totalCount: 0, totalAmount: 0 }
  );
}
