/**
 * Helper tampilan untuk halaman Ringkasan dan Analisis Penjualan.
 */
import { TIME_SLOT_DESCRIPTIONS, findPeakSlot, summarizeBusyTime } from './analyticsDeepDive.js';

/** Tanggal singkat WIB, contoh "7 Des". offsetDays = -1 untuk batas akhir eksklusif. */
export function formatShortDate(iso, offsetDays = 0) {
  const date = new Date(new Date(iso).getTime() + offsetDays * 24 * 60 * 60 * 1000);
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' });
}

/** "2026-12-07" menjadi "Sen 7" */
export function formatDayLabel(isoDate) {
  const date = new Date(`${isoDate}T00:00:00`);
  return `${date.toLocaleDateString('id-ID', { weekday: 'short' }).replace('.', '')} ${date.getDate()}`;
}

/** Angka ringkas untuk label batang: 1,2 jt atau 85 rb */
export function formatShortNumber(n) {
  if (n >= 1e6) return `${(n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  if (n >= 1e3) return `${Math.round(n / 1e3)} rb`;
  return String(n);
}

/** "06:00 - 11:00" menjadi ["06.00", "11.00"] */
export function slotHours(slot) {
  return TIME_SLOT_DESCRIPTIONS[slot].replaceAll(':', '.').split(' - ');
}

/**
 * Saran minggu ini dari data seluruh toko (tanpa filter). Maksimal tiga:
 * jam ramai, paket combo, dan menu yang perlu dicek.
 * Mengembalikan daftar kosong bila belum ada data, supaya halaman menampilkan langkah awal.
 */
export function buildWeeklyTodos({ heatmap = [], baskets = [], lowProducts = [], validOrders = 0 }) {
  const todos = [];
  const busy = summarizeBusyTime(heatmap);
  if (busy) {
    const slot = busy.topSlots[0];
    const [start, end] = slotHours(slot);
    const peak = findPeakSlot(heatmap);
    todos.push({
      action: 'jadwal',
      title: `Siapkan stok sebelum pukul ${start} WIB`,
      detail:
        `Blok ${slot.toLowerCase()} (${start} sampai ${end}) memuat ${busy.slotCount} dari ${busy.total} pesanan valid ` +
        `(${busy.percent}%). Paling padat: ${peak.day_of_week} ${peak.time_slot.toLowerCase()}, ${peak.order_count} pesanan.`,
    });
  }

  const combo = baskets.find((item) => item.meets_combo_threshold);
  if (combo) {
    todos.push({
      action: 'promo',
      combo,
      title: `Tawarkan paket ${combo.product_a_name} + ${combo.product_b_name}`,
      detail: `Keduanya dipesan bersama dalam ${combo.pair_count} pesanan.`,
    });
  }

  const low = lowProducts[0];
  if (low && validOrders > 0) {
    todos.push({
      action: 'menu',
      title: `Periksa ${low.product_name}`,
      detail: `Dilihat ${low.view_count} kali, terjual ${low.quantity} porsi. Cek foto, deskripsi, dan harganya.`,
    });
  }

  return todos;
}
