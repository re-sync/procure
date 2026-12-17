/**
 * Helper tampilan untuk halaman Ringkasan dan Analisis Penjualan.
 */
import { TIME_SLOT_DESCRIPTIONS, findPeakSlot, summarizeBusyTime } from './analyticsDeepDive.js';
import { formatRupiah } from './format.js';

/**
 * Di bawah jumlah pesanan valid ini, pola jam dan penjualan menu belum layak dijadikan saran.
 * Angka usulan, belum diuji ke data penjual.
 */
export const MIN_PESANAN_SARAN = 20;

/** Kalimat angka hari ini; hari yang belum ada pesanan tidak ditulis sebagai dua angka nol */
// Hanya jumlah pesanan: pesanan hari ini biasanya belum ditandai selesai, jadi omzetnya hampir selalu Rp 0
export function formatTodayLine({ orders_count }) {
  return orders_count ? `Hari ini: ${orders_count} pesanan masuk` : 'Hari ini belum ada pesanan';
}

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

/** "Malam" menjadi "18–23", untuk label sempit di ponsel */
export function slotHoursShort(slot) {
  return slotHours(slot)
    .map((jam) => jam.split('.')[0])
    .join('–');
}

/**
 * Saran minggu ini dari data seluruh toko (tanpa filter). Maksimal tiga:
 * jam ramai, paket combo, dan menu yang perlu dicek.
 * Jam ramai dan menu yang perlu dicek menunggu MIN_PESANAN_SARAN pesanan valid; paket combo
 * punya ambang sendiri (meets_combo_threshold).
 * Mengembalikan daftar kosong bila belum ada data, supaya halaman menampilkan langkah awal.
 */
export function buildWeeklyTodos({ heatmap = [], baskets = [], lowProducts = [], validOrders = 0 }) {
  const todos = [];
  const cukupData = validOrders >= MIN_PESANAN_SARAN;
  if (validOrders > 0 && !cukupData) {
    todos.push({
      action: 'tautan',
      title: 'Datanya masih sedikit',
      detail:
        `Baru ${validOrders} pesanan valid. Saran jam ramai dan menu yang perlu dicek muncul ` +
        `setelah ${MIN_PESANAN_SARAN} pesanan.`,
    });
  }

  const busy = cukupData ? summarizeBusyTime(heatmap) : null;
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
  if (low && cukupData) {
    todos.push({
      action: 'menu',
      title: `Periksa ${low.product_name}`,
      detail: `Dilihat ${low.view_count} kali, terjual ${low.quantity} porsi. Cek foto, deskripsi, dan harganya.`,
    });
  }

  return todos;
}

/**
 * Ringkasan seluruh toko untuk kartu pesanan menunggu dan saran.
 * Ringkasan utama dipakai hanya kalau data yang sedang dipegang tanpa filter: sesudah filter
 * dilepas, data itu masih hasil filter sampai pemuatan baru berhasil (bisa juga gagal).
 */
export function pickStoreWide({ summary, summaryIsStoreWide, insightsSummary }) {
  return summaryIsStoreWide ? summary : insightsSummary;
}

/**
 * Data baru menggantikan data lama. Bagian yang gagal dimuat memakai data terakhir,
 * tetapi hanya bila periodenya sama, supaya angka periode lain tidak tertukar.
 */
export function mergeInsights(previous, { days, summary, deepDive }) {
  const last = previous.days === days ? previous : {};
  return {
    days,
    summary: summary ?? last.summary ?? null,
    deepDive: deepDive ?? last.deepDive ?? null,
  };
}
