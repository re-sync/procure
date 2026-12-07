import React from 'react';
import { ShieldCheck, MapPin, MessageCircle } from 'lucide-react';

const display = { fontFamily: "'Inter Tight', 'Inter', sans-serif" };

// Inline Instagram glyph (lucide's Instagram icon was removed in newer versions)
function InstagramGlyph({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function StoreHeader({ store, whatsappUrl }) {
  // Only a plain handle becomes a link (the backend enforces this too)
  const igHandle = (store.instagram || '').trim().replace(/^@/, '');
  const igUrl = /^[A-Za-z0-9._]{1,30}$/.test(igHandle) ? `https://instagram.com/${igHandle}` : null;

  return (
    <section data-tour="header" className="relative overflow-hidden rounded-[32px] border border-line bg-card p-6 text-ink sm:p-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_120%_at_100%_0%,rgb(var(--line)/0.9)_0%,transparent_65%)]" />
      <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="flex items-start gap-4 sm:gap-5">
          {/* Store initial as an avatar */}
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[22px] bg-ink text-2xl font-medium text-page sm:h-20 sm:w-20 sm:text-3xl"
            style={display}
            aria-hidden="true"
          >
            {store.name?.charAt(0).toUpperCase()}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[30px] font-medium leading-tight tracking-[-0.03em] sm:text-[40px]" style={display}>
                {store.name}
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#4E8752]/30 bg-[#4E8752]/12 px-2.5 py-0.5 text-xs font-semibold text-[#3E7342] dark:text-[#8CC490]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Terverifikasi
              </span>
            </div>

            <p className="mt-1 font-mono text-xs text-muted">by.id/{store.slug}</p>

            {store.address && (
              <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
                <MapPin className="h-4 w-4 shrink-0" />
                <span>{store.address}</span>
              </p>
            )}

            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
              {store.description ||
                `Etalase resmi ${store.name}. Pilih menu yang ingin dipesan, lalu selesaikan pemesanan langsung via WhatsApp.`}
            </p>
          </div>
        </div>

        {(whatsappUrl || igUrl) && (
          <div data-tour="channels" className="flex shrink-0 items-center gap-2.5">
            {igUrl && (
              <a
                href={igUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`Instagram ${store.name}`}
                title={`@${igHandle}`}
                className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-line bg-page text-ink transition hover:-translate-y-0.5 hover:border-ink/30 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4A7C9B] motion-reduce:hover:translate-y-0"
              >
                <InstagramGlyph />
              </a>
            )}
            {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            title="Tanya penjual lewat WhatsApp"
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#4E8752] px-6 text-sm font-semibold text-[#FAF7F0] shadow-[0_10px_24px_-10px_rgba(78,135,82,0.7)] transition hover:-translate-y-0.5 hover:bg-[#447A48] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4A7C9B] motion-reduce:hover:translate-y-0"
          >
            <MessageCircle className="h-4 w-4" />
            Chat Penjual
          </a>
            )}
          </div>
        )}
      </div>
    </section>
  );
}