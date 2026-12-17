import React from 'react';
import { Calendar, Check, ChevronDown, Copy, RefreshCw, Flame, Package, AlertTriangle } from 'lucide-react';
import { useLocation } from 'react-router-dom';

import SellerNavbar from '../../components/organisms/SellerNavbar.jsx';
import AlertBanner from '../../components/atoms/AlertBanner.jsx';
import Pagination from '../../components/molecules/Pagination.jsx';
import {
  SellerPage,
  PageTitle,
  PillButton,
  PeriodSelect,
  Chip,
  LoadingBlock,
  display,
  focusRing,
} from '../../components/molecules/SellerUI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAnalyticsDeepDive } from '../../hooks/useAnalyticsDeepDive.js';
import { useStoreInsights } from '../../hooks/useStoreInsights.js';
import { DAYS_OF_WEEK, TIME_SLOTS, findPeakSlot } from '../../utils/analyticsDeepDive.js';
import { MIN_PESANAN_SARAN, formatShortDate, slotHours, slotHoursShort } from '../../utils/dasbor.js';
import './dasbor.css';

const HEAT_LABELS = ['Kosong', 'Sepi', 'Sedang', 'Ramai', 'Puncak'];
const heatLevel = (count, max) => {
  if (!count || !max) return 0;
  const t = count / max;
  if (t >= 0.85) return 4;
  if (t >= 0.55) return 3;
  if (t >= 0.25) return 2;
  return 1;
};
const KEY_STYLES = [
  { border: '1px dashed rgb(var(--line))' },
  { background: 'rgb(var(--h1))' },
  { background: 'rgb(var(--h2))' },
  { background: 'rgb(var(--h3))' },
  { background: 'rgb(var(--h4))', boxShadow: 'inset 0 0 0 2px rgb(var(--ink))' },
];

function CopyPromoButton({ copied, onClick, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition cursor-pointer ${focusRing} ${
        copied ? 'bg-[#4E8752] text-[#FAF7F0]' : 'bg-ink text-page hover:opacity-90'
      } ${className}`}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? 'Tersalin!' : 'Salin Promo WA'}</span>
    </button>
  );
}

function InsightCard({ icon: Icon, title, children }) {
  return (
    <section className="v7-utama flex flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#D4A338]/20 text-[rgb(var(--accent-ink))]">
          <Icon className="h-4 w-4" />
        </span>
        <h2 className="text-[15px] font-medium" style={display}>
          {title}
        </h2>
      </div>
      <p className="text-sm leading-relaxed text-muted [&_strong]:font-semibold [&_strong]:text-ink">{children}</p>
    </section>
  );
}

function Section({ id, title, subtitle, children }) {
  return (
    <section id={id} tabIndex={id ? -1 : undefined} className="v7-rinci scroll-mt-24 focus:outline-none">
      <h2 className="text-lg font-medium tracking-[-0.02em]" style={display}>
        {title}
      </h2>
      {subtitle && <p className="mt-1 max-w-[70ch] text-[13.5px] text-muted">{subtitle}</p>}
      {children}
    </section>
  );
}

function EmptyNote({ title, children }) {
  return (
    <div className="mt-4 rounded-2xl border border-dashed border-line p-4 text-[13px] text-muted">
      <p className="font-semibold text-ink">{title}</p>
      <p className="mt-1">{children}</p>
    </div>
  );
}

// Jumlah pesanan per hari dan blok waktu, dengan total di tepi
function Heatmap({ matrix, maxCount, topSlot, total }) {
  const slotTotals = TIME_SLOTS.map((slot) => DAYS_OF_WEEK.reduce((sum, day) => sum + (matrix[day]?.[slot] || 0), 0));

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label="Heatmap jadwal ramai pesanan"
      className={`mt-4 hidden overflow-x-auto sm:block ${focusRing}`}
    >
      <table className="v7-heat">
        <caption className="sr-only">Jumlah pesanan valid per hari dan blok waktu (WIB)</caption>
        <thead>
          <tr>
            <td />
            {TIME_SLOTS.map((slot) => (
              <th key={slot} scope="col">
                {slot}
                <small className="block text-[11.5px] font-normal">{slotHours(slot).join(' sampai ')}</small>
              </th>
            ))}
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {DAYS_OF_WEEK.map((day) => (
            <tr key={day}>
              <th scope="row">{day}</th>
              {TIME_SLOTS.map((slot) => {
                const count = matrix[day]?.[slot] || 0;
                const label = `${day} ${slot.toLowerCase()}: ${count} pesanan`;
                return (
                  <td key={slot} className={`l${heatLevel(count, maxCount)}`} title={label} aria-label={label}>
                    {count}
                  </td>
                );
              })}
              <td className="tot">{TIME_SLOTS.reduce((sum, slot) => sum + (matrix[day]?.[slot] || 0), 0)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            {slotTotals.map((value, i) => (
              <td key={TIME_SLOTS[i]} className={TIME_SLOTS[i] === topSlot ? 'sum' : ''}>
                {value}
              </td>
            ))}
            <td className="sum">{total}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

// Heatmap di ponsel: sumbunya dibalik (blok waktu jadi baris, hari jadi kolom), supaya lima blok
// dan tujuh hari muat tanpa digeser. Tabel lebar (di atas) hanya dipakai mulai 640 px.
function HeatmapPonsel({ matrix, maxCount, topSlot, total }) {
  const jumlah = (day, slot) => matrix[day]?.[slot] || 0;
  const slotTotals = TIME_SLOTS.map((slot) => DAYS_OF_WEEK.reduce((sum, day) => sum + jumlah(day, slot), 0));
  const dayTotals = DAYS_OF_WEEK.map((day) => TIME_SLOTS.reduce((sum, slot) => sum + jumlah(day, slot), 0));

  return (
    <div className="mt-4 sm:hidden">
      <table className="v7-heat v7-heat-ponsel">
        <caption className="sr-only">Jumlah pesanan valid per blok waktu dan hari (WIB), total {total}</caption>
        <thead>
          <tr>
            <td />
            {DAYS_OF_WEEK.map((day) => (
              <th key={day} scope="col" aria-label={day}>
                {day.slice(0, 3)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {TIME_SLOTS.map((slot, i) => (
            <tr key={slot}>
              <th scope="row">
                {slot}
                <small className={`block text-[11.5px] ${slot === topSlot ? 'font-semibold text-ink' : 'font-normal text-muted'}`}>
                  {slotHoursShort(slot)} · {slotTotals[i]}
                </small>
              </th>
              {DAYS_OF_WEEK.map((day) => {
                const count = jumlah(day, slot);
                const label = `${day} ${slot.toLowerCase()}: ${count} pesanan`;
                return (
                  <td key={day} className={`l${heatLevel(count, maxCount)}`} title={label} aria-label={label}>
                    {count}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            {dayTotals.map((value, i) => (
              <td key={DAYS_OF_WEEK[i]}>{value}</td>
            ))}
          </tr>
        </tfoot>
      </table>
      <p className="mt-2 text-[12.5px] text-muted">Di bawah nama blok: jam (WIB) dan total pesanan blok itu.</p>
    </div>
  );
}

// Jam tepatnya (0 sampai 23), melengkapi blok waktu di heatmap
function HourlyChart({ hours, dari, sampai }) {
  const counts = Array.from({ length: 24 }, (_, h) => hours.find((item) => item.hour === h)?.count || 0);
  const max = Math.max(...counts);
  const peak = counts.indexOf(max);
  const pad = (h) => String(h).padStart(2, '0');
  const jumlah = counts.reduce((a, b) => a + b, 0);
  // Sebut periodenya, supaya tidak terbaca sebagai "hari ini"
  const rentang = !dari
    ? 'semua hari pada periode ini'
    : dari === sampai
      ? `tanggal ${formatShortDate(dari)}`
      : `semua hari antara ${formatShortDate(dari)} dan ${formatShortDate(sampai)}`;

  return (
    <div className="mt-6 border-t border-line pt-5">
      <h3 className="text-[15px] font-semibold">Per jam (WIB)</h3>
      <p className="mt-1 text-[13.5px] text-muted">
        {max
          ? `Gabungan ${jumlah} pesanan dari ${rentang}, dikelompokkan menurut jam. Puncak pukul ${pad(peak)}.00 dengan ${max} pesanan.`
          : 'Belum ada pesanan pada periode ini.'}
      </p>
      <div
        role="img"
        aria-label={`Pesanan per jam: ${counts.map((c, h) => (c ? `${h}.00 ${c}` : null)).filter(Boolean).join(', ')}`}
        className="mt-3.5 grid h-[140px] grid-cols-[repeat(24,minmax(0,1fr))] items-end gap-[3px]"
      >
        {counts.map((count, h) => (
          <span
            key={h}
            title={`${pad(h)}.00: ${count} pesanan`}
            className="block min-h-[2px] rounded-t-[5px]"
            style={{
              height: `${max ? (count / max) * 100 : 0}%`,
              background: count && h === peak ? '#D4A338' : 'rgb(var(--bar))',
            }}
          />
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-[repeat(24,minmax(0,1fr))] gap-[3px] text-center text-[11.5px] text-muted" aria-hidden="true">
        {counts.map((_, h) => (
          <span key={h}>{h % 3 === 0 ? pad(h) : ''}</span>
        ))}
      </div>
    </div>
  );
}

// Keterangan warna heatmap; grafik per jam baru tampil kalau diminta
function DetailJam({ hours, dari, sampai }) {
  const [terbuka, setTerbuka] = React.useState(false);

  return (
    <>
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[12.5px] text-muted">
          {HEAT_LABELS.map((label, i) => (
            <span key={label} className="inline-flex items-center gap-1.5">
              <span className="inline-block h-3.5 w-[22px] rounded" style={KEY_STYLES[i]} />
              {label}
            </span>
          ))}
        </div>
        <PillButton onClick={() => setTerbuka((v) => !v)} aria-expanded={terbuka} aria-controls="grafik-per-jam" className="!text-[13px]">
          {terbuka ? 'Sembunyikan per jam' : 'Lihat per jam'}
          <ChevronDown className={`h-3.5 w-3.5 ${terbuka ? 'rotate-180' : ''}`} />
        </PillButton>
      </div>
      <div id="grafik-per-jam">{terbuka && <HourlyChart hours={hours} dari={dari} sampai={sampai} />}</div>
    </>
  );
}

function MenuTable({ title, caption, icon: Icon, rows }) {
  return (
    <div className="min-w-0 rounded-[20px] border border-line px-4 py-4">
      <h3 className="flex items-center gap-1.5 text-[15px] font-semibold">
        {Icon && <Icon className="h-4 w-4 text-[rgb(var(--accent-ink))]" />}
        {title}
      </h3>
      <p className="mb-2 mt-0.5 text-[12.5px] text-muted">{caption}</p>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px]">
            <thead>
              <tr className="text-left text-[12.5px] text-muted">
                <th className="pb-2 font-medium">Menu</th>
                <th className="pb-2 pl-3 text-right font-medium">Terjual</th>
                <th className="pb-2 pl-3 text-right font-medium">Dilihat</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.product_id} className="border-t border-line">
                  <td className="py-2.5">{row.product_name}</td>
                  <td className="py-2.5 pl-3 text-right">{row.quantity}</td>
                  <td className="whitespace-nowrap py-2.5 pl-3 text-right">{row.view_count} kali</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-[13.5px] text-muted">Belum ada pesanan pada periode ini.</p>
      )}
    </div>
  );
}

// Analisis terakhir disimpan per toko, supaya kembali ke halaman ini langsung tampil
export default function AnalyticsDeepDivePage() {
  const { seller } = useAuth();
  return <AnalyticsContent key={seller?.store?.id || 'no-store'} storeName={seller?.store?.name || 'Toko Anda'} />;
}

function AnalyticsContent({ storeName }) {
  const {
    days, setDays, loading, error, copiedKey, setBasketPage, fetchDeepDiveData, handleCopyBundle,
    deepDiveData, basketPage, totalBasketPages, paginatedBaskets, heatmapMatrix, maxOrderCount, busyTime,
  } = useAnalyticsDeepDive(storeName);
  // Jam per jam dan performa menu berasal dari ringkasan, dengan periode yang sama
  const insights = useStoreInsights({ days });
  const summary = insights.summary;

  const refresh = () => {
    fetchDeepDiveData(days);
    insights.reload();
  };

  const baskets = deepDiveData?.basket_cooccurrence || [];
  const topPair = baskets[0] || null;
  const peak = findPeakSlot(deepDiveData?.heatmap || []);
  const total = busyTime?.total || 0;
  const cukupData = total >= MIN_PESANAN_SARAN;
  const belumCukup = `Datanya masih sedikit (di bawah ${MIN_PESANAN_SARAN} pesanan), jadi belum bisa dijadikan patokan stok.`;
  // Tanggal datang dari ringkasan; dipakai hanya kalau jumlah pesanannya sama dengan heatmap,
  // supaya tanggal dari filter sebelumnya tidak menempel saat data masih dimuat atau gagal
  const jumlahRingkasan = summary?.busy_hours_distribution?.reduce((a, j) => a + j.count, 0);
  const { first_order_date: dari, last_order_date: sampai } = summary || {};
  const periode =
    !dari || jumlahRingkasan !== total
      ? ''
      : dari === sampai
        ? ` pada ${formatShortDate(dari)}`
        : ` antara ${formatShortDate(dari)} dan ${formatShortDate(sampai)}`;

  // Tunggu bagian di atas terisi dulu; kalau tidak, posisi tujuan bergeser setelah digulir
  const { hash, key: lokasi } = useLocation();
  const siapDigulir = Boolean(deepDiveData && (summary || insights.error));
  const sudahDigulir = React.useRef(null);
  React.useEffect(() => {
    // Sekali saja per kunjungan, supaya ganti filter tidak menarik layar kembali ke sini
    if (hash !== '#jadwal' || !siapDigulir || sudahDigulir.current === lokasi) return;
    sudahDigulir.current = lokasi;
    const tujuan = document.getElementById('jadwal');
    tujuan?.scrollIntoView({ block: 'start' });
    tujuan?.focus({ preventScroll: true });
  }, [hash, lokasi, siapDigulir]);

  return (
    <SellerPage navbar={<SellerNavbar />} mainClassName="dasbor-v7 v7-analisis">
      <PageTitle
        title="Analisis Penjualan"
        subtitle="Menu apa yang dibeli bersamaan, menu mana yang laku, dan kapan pelanggan memesan. Semua jam dalam WIB."
        actions={
          <>
            <PeriodSelect value={days} onChange={setDays} ariaLabel="Filter periode analisis" short />
            <PillButton onClick={refresh} disabled={loading} aria-label="Segarkan data" title="Segarkan data" className="!w-10 !px-0">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </PillButton>
          </>
        }
      />

      {loading && !deepDiveData && <LoadingBlock text="Menyiapkan insight penjualan..." />}

      <AlertBanner variant="error">{error || insights.error}</AlertBanner>

      {deepDiveData && (
        <div className="space-y-3.5">
          {/* 1. Tiga pola utama */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            <InsightCard icon={Flame} title="Waktu paling ramai">
              {!busyTime ? (
                'Belum ada pola jam ramai. Insight akan muncul otomatis setelah ada pesanan masuk.'
              ) : busyTime.topSlots.length === 1 ? (
                <>
                  Blok <strong>{busyTime.topSlots[0].toLowerCase()}</strong> ({slotHours(busyTime.topSlots[0]).join(' sampai ')}{' '}
                  WIB) memuat{' '}
                  <strong>
                    {busyTime.slotCount} dari {total} pesanan valid ({busyTime.percent}%)
                  </strong>
                  . {cukupData ? 'Siapkan stok sebelum blok ini dimulai.' : belumCukup}
                </>
              ) : (
                <>
                  Blok <strong>{busyTime.topSlots.join(' dan ').toLowerCase()}</strong> sama ramainya: masing-masing{' '}
                  {busyTime.slotCount} dari {total} pesanan valid ({busyTime.percent}%).{' '}
                  {cukupData ? 'Siapkan stok sebelum blok-blok ini.' : belumCukup}
                </>
              )}
            </InsightCard>

            <InsightCard icon={Calendar} title="Hari tersibuk">
              {!busyTime ? (
                'Belum ada hari tersibuk. Akan muncul otomatis setelah ada pesanan masuk.'
              ) : busyTime.topDay ? (
                <>
                  <strong>{busyTime.topDay}</strong> dengan <strong>{busyTime.dayCount} pesanan</strong> (
                  {Math.round((busyTime.dayCount / total) * 100)}% dari seminggu). Puncaknya {peak.day_of_week}{' '}
                  {peak.time_slot.toLowerCase()}, {peak.order_count} pesanan.
                </>
              ) : (
                <>
                  Ada beberapa hari yang sama ramainya, masing-masing <strong>{busyTime.dayCount} pesanan</strong>.
                </>
              )}
            </InsightCard>

            <InsightCard icon={Package} title="Peluang paket combo">
              {topPair && topPair.meets_combo_threshold ? (
                <>
                  <strong>
                    {topPair.product_a_name} + {topPair.product_b_name}
                  </strong>{' '}
                  dipesan bersama {topPair.pair_count} kali. Cocok dijadikan paket promo di WhatsApp.
                </>
              ) : topPair ? (
                'Belum ada pasangan menu yang dipesan bersama minimal 3 kali.'
              ) : (
                'Belum ada pasangan menu yang sering dibeli bersamaan dalam satu pesanan.'
              )}
            </InsightCard>
          </div>

          {/* 2. Menu yang dibeli bersamaan */}
          <Section
            title="Menu yang sering dibeli bersamaan"
            subtitle="Salin teks promosi paket combo untuk dibagikan ke status atau chat WhatsApp pelanggan."
          >
            {baskets.length === 0 ? (
              <EmptyNote title="Belum ada pola pembelian multi-item">
                Tabel ini terisi setelah pelanggan memesan lebih dari satu menu dalam satu pesanan.
              </EmptyNote>
            ) : (
              <div className="mt-5 space-y-3.5">
                {/* Phones */}
                <div className="space-y-3 md:hidden">
                  {paginatedBaskets.map((item) => {
                    const pairKey = `${item.product_a_id}-${item.product_b_id}`;
                    return (
                      <div key={pairKey} className="space-y-3 rounded-3xl border border-line bg-card p-4 dark:bg-page">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold">
                            {item.product_a_name} <span className="text-[#C85A4B]">+</span> {item.product_b_name}
                          </p>
                          <Chip tone="warning">{item.pair_count}x</Chip>
                        </div>
                        <p className="rounded-2xl border border-line p-3 text-xs leading-relaxed text-muted dark:bg-card">
                          {item.bundle_suggestion}
                        </p>
                        {/* Tombol promo hanya untuk pasangan yang dipesan bersama minimal 3x */}
                        {item.meets_combo_threshold && (
                          <CopyPromoButton
                            copied={copiedKey === pairKey}
                            onClick={() => handleCopyBundle(item, pairKey)}
                            className="min-h-[44px] w-full"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Tablet and up */}
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Pasangan menu yang sering dibeli bersamaan"
                  className={`hidden overflow-x-auto rounded-2xl border border-line md:block ${focusRing}`}
                >
                  <table className="w-full border-collapse text-left text-ink">
                    <thead>
                      <tr className="border-b border-line bg-card text-[11px] font-semibold uppercase tracking-wider text-muted dark:bg-page">
                        <th className="px-4 py-3.5">Pasangan Menu</th>
                        <th className="whitespace-nowrap px-4 py-3.5 text-center">Dibeli Bersama</th>
                        <th className="px-4 py-3.5">Saran Paket Promo</th>
                        <th className="px-4 py-3.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line text-sm">
                      {paginatedBaskets.map((item) => {
                        const pairKey = `${item.product_a_id}-${item.product_b_id}`;
                        return (
                          <tr key={pairKey} className="transition-colors hover:bg-card/60 dark:hover:bg-page/60">
                            <td className="px-4 py-3.5 font-semibold">
                              {item.product_a_name} <span className="font-bold text-[#C85A4B]">+</span>{' '}
                              {item.product_b_name}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-center">
                              <Chip tone="warning">{item.pair_count}x dipesan</Chip>
                            </td>
                            <td className="px-4 py-3.5 text-xs leading-relaxed text-muted">{item.bundle_suggestion}</td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-right">
                              {/* Tombol promo hanya untuk pasangan yang dipesan bersama minimal 3x */}
                              {item.meets_combo_threshold ? (
                                <CopyPromoButton
                                  copied={copiedKey === pairKey}
                                  onClick={() => handleCopyBundle(item, pairKey)}
                                  className="h-9"
                                />
                              ) : (
                                <span className="text-xs text-muted">Belum cukup data</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <Pagination page={basketPage} totalPages={totalBasketPages} totalItems={baskets.length} onPageChange={setBasketPage} />
              </div>
            )}
          </Section>

          {/* 3. Performa menu */}
          <Section
            title="Performa menu"
            subtitle="Berapa porsi terjual dibanding berapa kali menu dilihat di etalase. Menu yang sering dilihat tapi jarang dibeli perlu dicek foto, deskripsi, dan harganya."
          >
            {summary ? (
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <MenuTable title="Terlaris" caption="3 menu dengan porsi terjual terbanyak" rows={summary.top_products || []} />
                <MenuTable
                  title="Perlu dicek"
                  icon={AlertTriangle}
                  caption="Penjualan terendah (20% menu terbawah)"
                  rows={summary.low_performing_products || []}
                />
              </div>
            ) : (
              <p className="mt-4 text-[13px] text-muted">{insights.error ? 'Data menu belum bisa dimuat.' : 'Memuat data menu...'}</p>
            )}
          </Section>

          {/* 4. Jadwal ramai: rujukan, jadi paling bawah. Tujuan tombol "Lihat jadwal ramai" di Ringkasan */}
          <Section
            id="jadwal"
            title="Kapan pelanggan memesan"
            subtitle={
              total
                ? `Angka di tiap kotak adalah jumlah pesanan. Dari ${total} pesanan valid${periode}; warna lebih pekat berarti lebih ramai.`
                : 'Belum ada pesanan valid.'
            }
          >
            {total ? (
              <>
                <Heatmap
                  matrix={heatmapMatrix}
                  maxCount={maxOrderCount}
                  topSlot={busyTime.topSlots.length === 1 ? busyTime.topSlots[0] : null}
                  total={total}
                />
                <HeatmapPonsel
                  matrix={heatmapMatrix}
                  maxCount={maxOrderCount}
                  topSlot={busyTime.topSlots.length === 1 ? busyTime.topSlots[0] : null}
                  total={total}
                />
                <DetailJam
                  hours={summary?.busy_hours_distribution || []}
                  dari={summary?.first_order_date}
                  sampai={summary?.last_order_date}
                />
              </>
            ) : (
              <EmptyNote title="Belum ada jadwal ramai">
                Jumlah pesanan per hari, blok waktu, dan jam (WIB) terisi otomatis setelah pesanan masuk.
              </EmptyNote>
            )}
          </Section>
        </div>
      )}
    </SellerPage>
  );
}
