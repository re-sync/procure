import { useMemo, useState } from 'react';

// Orders that are finished one way or another: they belong in the sales history, not the inbox.
export const HISTORY_STATUSES = ['SELESAI', 'DITOLAK'];
export const PAGE_SIZE = 20;

const DAY_MS = 24 * 60 * 60 * 1000;

// Spreadsheet apps run a cell as a formula when it starts with = + - @ (or a tab/CR).
// Buyer names and notes come from the public checkout form, so prefix those cells with ' to keep them as text.
function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function itemsSummary(order) {
  return (order.items || []).map((it) => `${it.quantity}x ${it.product_name}`).join(', ');
}

// initialDays: periode awal ('' = semua waktu); dipakai tombol "Lihat riwayat" di Ringkasan (?days=)
export function useSalesHistory(orders, { initialDays = '30' } = {}) {
  const [days, setDays] = useState(initialDays);
  const [status, setStatus] = useState('ALL');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  // Every finished order, newest first
  const history = useMemo(
    () =>
      (orders || [])
        .filter((o) => HISTORY_STATUSES.includes(o.status))
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
    [orders]
  );

  // Period + search apply to everything below; the status filter only narrows the list.
  const inPeriod = useMemo(() => {
    const since = days ? Date.now() - Number(days) * DAY_MS : null;
    const q = query.trim().toLowerCase();
    return history.filter((o) => {
      if (since && new Date(o.created_at).getTime() < since) return false;
      if (!q) return true;
      return (
        o.customer_name?.toLowerCase().includes(q) ||
        o.customer_phone?.includes(q) ||
        o.id?.toLowerCase().startsWith(q.replace(/^#/, '')) ||
        itemsSummary(o).toLowerCase().includes(q)
      );
    });
  }, [history, days, query]);

  const filtered = useMemo(
    () => (status === 'ALL' ? inPeriod : inPeriod.filter((o) => o.status === status)),
    [inPeriod, status]
  );

  // Summary for the chosen period and search (ignores the status filter, so the numbers don't jump around)
  const summary = useMemo(() => {
    const completed = inPeriod.filter((o) => o.status === 'SELESAI');
    const revenue = completed.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
    return {
      revenue,
      completedCount: completed.length,
      rejectedCount: inPeriod.length - completed.length,
      averageOrder: completed.length ? Math.round(revenue / completed.length) : 0,
    };
  }, [inPeriod]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Any filter change goes back to page 1
  const withReset = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  const exportCsv = (storeSlug = 'toko') => {
    const header = ['Tanggal', 'No. Pesanan', 'Pembeli', 'No. HP', 'Item', 'Total (Rp)', 'Status'];
    const rows = filtered.map((o) => [
      new Date(o.created_at).toLocaleString('id-ID'),
      o.id,
      o.customer_name,
      o.customer_phone,
      itemsSummary(o),
      o.total_amount,
      o.status === 'SELESAI' ? 'Selesai' : 'Ditolak',
    ]);
    // BOM so Excel opens Indonesian text in UTF-8; semicolons because Excel in id-ID uses comma as the decimal mark.
    const csv = '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `riwayat-penjualan-${storeSlug}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return {
    days,
    setDays: withReset(setDays),
    status,
    setStatus: withReset(setStatus),
    query,
    setQuery: withReset(setQuery),
    page: safePage,
    setPage,
    totalPages,
    filtered,
    pageItems,
    summary,
    historyCount: history.length,
    exportCsv,
    itemsSummary,
  };
}