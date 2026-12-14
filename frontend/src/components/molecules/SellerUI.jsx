// Shared building blocks for the seller pages, in the same style as the dashboard:
// theme colours (bg-page, bg-card, text-ink, text-muted, border-line), Inter Tight headings, pill buttons, rounded tiles.
import React from 'react';
import { Loader2, Search, X } from 'lucide-react';

export const display = { fontFamily: "'Inter Tight', 'Inter', sans-serif" };
export const body = { fontFamily: "'Inter', system-ui, sans-serif" };
export const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A7C9B]';

// Full page shell: themed background + navbar slot + <main> (the navbar's page-switch animation targets <main>).
export function SellerPage({ navbar, children, after, mainClassName = '' }) {
  return (
    <div className="flex min-h-screen flex-col bg-page text-ink antialiased" style={body}>
      {navbar}
      <main className={`mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8 ${mainClassName}`}>
        {children}
      </main>
      {after}
    </div>
  );
}

// Page title row, like the dashboard header.
export function PageTitle({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="text-[28px] font-medium leading-tight tracking-[-0.03em] sm:text-[36px]" style={display}>
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-xs text-muted sm:text-sm">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const pillBase =
  'inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition sm:text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ' +
  focusRing;
const pillVariants = {
  outline: 'border border-line bg-card text-ink hover:bg-line',
  solid: 'bg-ink text-page hover:opacity-90',
  danger: 'bg-[#C85A4B] text-[#FAF7F0] hover:bg-[#B34E40]',
};

export function PillButton({ variant = 'outline', className = '', type = 'button', ...props }) {
  return <button type={type} className={`${pillBase} ${pillVariants[variant]} ${className}`} {...props} />;
}

// Rounded tile, same as the dashboard bento tiles.
export function Tile({ className = '', children, as: Tag = 'section', ...props }) {
  return (
    <Tag className={`rounded-[28px] border border-line bg-card p-5 sm:p-6 ${className}`} {...props}>
      {children}
    </Tag>
  );
}

// Small rounded label. Tones use the palette status colours.
export function Chip({ tone = 'neutral', className = '', children }) {
  const tones = {
    neutral: 'border-line bg-page text-muted',
    success: 'border-[#4E8752]/30 bg-[#4E8752]/12 text-[#3E7342] dark:text-[#8CC490]',
    warning: 'border-[#D4A338]/35 bg-[#D4A338]/15 text-[#9A7418] dark:text-[#E3BB5C]',
    error: 'border-[#C85A4B]/35 bg-[#C85A4B]/12 text-[#A94738] dark:text-[#E08A7D]',
    info: 'border-[#4A7C9B]/35 bg-[#4A7C9B]/12 text-[#3B6681] dark:text-[#8DB6D0]',
    ink: 'border-transparent bg-ink text-page',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function LoadingBlock({ text }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[28px] border border-line bg-card py-16">
      <Loader2 className="mb-2 h-6 w-6 animate-spin text-muted" />
      <p className="text-xs text-muted">{text}</p>
    </div>
  );
}

export function EmptyBlock({ icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center rounded-[28px] border border-dashed border-line bg-card px-6 py-14 text-center">
      {icon && (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-page text-muted">{icon}</div>
      )}
      <h3 className="text-lg font-medium tracking-[-0.01em]" style={display}>
        {title}
      </h3>
      {description && <p className="mt-1 max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function SearchField({ value, onChange, placeholder, ariaLabel, className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="h-11 w-full rounded-full border border-line bg-page pl-10 pr-10 text-sm text-ink outline-none transition placeholder:text-muted focus:border-ink/40 focus:ring-2 focus:ring-ink/10 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Hapus pencarian"
          className={`absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted transition hover:bg-line hover:text-ink cursor-pointer ${focusRing}`}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

// Period filter select styled as a pill (used by dashboard-like pages).
// `short` memakai label pendek; hanya dipakai di halaman Ringkasan dan Analisis Penjualan
// supaya filter muat satu baris. Halaman lain tetap memakai label bawaan.
export function PeriodSelect({ value, onChange, ariaLabel, short = false }) {
  return (
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`${pillBase} ${pillVariants.outline} pr-8 focus:outline-none focus:ring-2 focus:ring-ink/10`}
    >
      <option value="">{short ? 'Semua waktu' : 'Semua Waktu'}</option>
      <option value="7">{short ? '7 hari' : '7 Hari Terakhir'}</option>
      <option value="30">{short ? '30 hari' : '30 Hari Terakhir'}</option>
      <option value="90">{short ? '90 hari' : '90 Hari Terakhir'}</option>
    </select>
  );
}