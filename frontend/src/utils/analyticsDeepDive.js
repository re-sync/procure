export const DAYS_OF_WEEK = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
];

export const TIME_SLOTS = [
  'Pagi',
  'Siang',
  'Sore',
  'Malam',
  'Dini Hari',
];

export const TIME_SLOT_DESCRIPTIONS = {
  Pagi: '06:00 - 11:00',
  Siang: '11:00 - 15:00',
  Sore: '15:00 - 18:00',
  Malam: '18:00 - 23:00',
  'Dini Hari': '23:00 - 06:00',
};

/**
 * Format desimal (0.225) ke string persentase format Indonesia ("22,5%").
 */
export function formatPercentage(val, decimals = 1) {
  const angka = val === null || val === undefined || isNaN(val) ? 0 : Number(val) * 100;
  return `${angka.toFixed(decimals).replace('.', ',')}%`;
}

/**
 * Membentuk matriks lookup heatmap berstruktur { [day]: { [slot]: order_count } }
 */
export function buildHeatmapMatrix(heatmapCells = []) {
  const matrix = {};
  for (const day of DAYS_OF_WEEK) {
    matrix[day] = {};
    for (const slot of TIME_SLOTS) {
      matrix[day][slot] = 0;
    }
  }

  for (const cell of heatmapCells) {
    if (matrix[cell.day_of_week] && matrix[cell.day_of_week][cell.time_slot] !== undefined) {
      matrix[cell.day_of_week][cell.time_slot] = cell.order_count;
    }
  }

  return matrix;
}

/**
 * Ringkasan waktu ramai dari heatmap, konsisten dengan aturan saran 4 di backend:
 * pesanan valid dijumlahkan per blok waktu (semua hari), lalu dicari blok teratas.
 * Mengembalikan null bila belum ada pesanan. topSlots berisi lebih dari satu blok bila seri.
 * topDay = hari dengan pesanan terbanyak, null bila seri.
 */
export function summarizeBusyTime(heatmapCells = []) {
  const slotTotals = Object.fromEntries(TIME_SLOTS.map((s) => [s, 0]));
  const dayTotals = Object.fromEntries(DAYS_OF_WEEK.map((d) => [d, 0]));
  let total = 0;
  for (const cell of heatmapCells || []) {
    if (slotTotals[cell.time_slot] === undefined || dayTotals[cell.day_of_week] === undefined) continue;
    slotTotals[cell.time_slot] += cell.order_count;
    dayTotals[cell.day_of_week] += cell.order_count;
    total += cell.order_count;
  }
  if (total === 0) return null;

  const maxSlot = Math.max(...Object.values(slotTotals));
  const topSlots = TIME_SLOTS.filter((s) => slotTotals[s] === maxSlot);
  const maxDay = Math.max(...Object.values(dayTotals));
  const topDays = DAYS_OF_WEEK.filter((d) => dayTotals[d] === maxDay);

  return {
    topSlots,
    slotCount: maxSlot,
    total,
    percent: Math.round((maxSlot / total) * 100),
    topDay: topDays.length === 1 ? topDays[0] : null,
    dayCount: maxDay,
  };
}

/**
 * Mencari hari dan blok waktu puncak dengan jumlah pesanan tertinggi.
 */
export function findPeakSlot(heatmapCells = []) {
  if (!heatmapCells || heatmapCells.length === 0) {
    return { day_of_week: 'Senin', time_slot: 'Siang', order_count: 0 };
  }

  let peak = heatmapCells[0];
  for (const cell of heatmapCells) {
    if (cell.order_count > peak.order_count) {
      peak = cell;
    }
  }
  return peak;
}

/**
 * Menentukan kelas warna Tailwind berdasarkan rasio intensitas terhadap order_count maksimum.
 */
export function getHeatmapCellColor(count, maxCount) {
  if (!count || count === 0) {
    return 'bg-gray-50 text-gray-400 border-gray-100';
  }
  if (!maxCount || maxCount <= 0) {
    return 'bg-indigo-50 text-indigo-700 border-indigo-100';
  }

  const ratio = count / maxCount;
  if (ratio > 0.75) {
    return 'bg-indigo-600 text-white font-bold border-indigo-700 shadow-sm';
  }
  if (ratio > 0.5) {
    return 'bg-indigo-400 text-white font-semibold border-indigo-500';
  }
  if (ratio > 0.25) {
    return 'bg-indigo-200 text-indigo-900 font-medium border-indigo-300';
  }
  return 'bg-indigo-50 text-indigo-800 border-indigo-100';
}

/**
 * Menghasilkan teks draf promosi bundling yang siap dibagikan ke WhatsApp.
 */
export function generateBundlePromoDraft(basketItem, discountPercent = 10, storeName = 'Kedai Kami') {
  if (!basketItem) return '';
  const { product_a_name, product_b_name, pair_count } = basketItem;
  return (
    `🔥 *PROMO COMBO HEMAT SPESIAL UMKM* 🔥\n\n` +
    `Halo Pelanggan Setia ${storeName}! ✨\n` +
    `Menu favorit yang paling sering dipesan barengan kini ada paket hematnya:\n\n` +
    `🍽️ *Paket Combo:* ${product_a_name} + ${product_b_name}\n` +
    `💰 *Diskon Spesial:* Hemat ${discountPercent}%\n` +
    `⭐ *Telah dipesan:* ${pair_count}x oleh pecinta kuliner lain!\n\n` +
    `Yuk pesan langsung sekarang sebelum kehabisan!`
  );
}
