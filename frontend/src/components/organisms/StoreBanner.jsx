import React, { useState } from 'react';
import { ArrowDown, Megaphone } from 'lucide-react';

const display = { fontFamily: "'Inter Tight', 'Inter', sans-serif" };

// Per-seller themes. Each store picks one; the accent drives the banner tint,
// the promo strip and the order buttons so every storefront feels distinct.
// accent = main colour, glow = lighter partner used in the fallback gradient.
export const STORE_THEMES = {
  warm:       { accent: '#4A443B', glow: '#8A8172', label: 'Warm' },
  terracotta: { accent: '#C85A4B', glow: '#E08C7E', label: 'Terracotta' },
  forest:     { accent: '#4E8752', glow: '#86B98A', label: 'Forest' },
  ocean:      { accent: '#4A7C9B', glow: '#86AEC6', label: 'Ocean' },
  amber:      { accent: '#B8862A', glow: '#E3C06A', label: 'Amber' },
};

/**
 * Promotional banner for a storefront, shown between the store header and the
 * recommendation section. Everything is optional and falls back cleanly:
 *
 *   store.theme       one of STORE_THEMES keys (default "warm")
 *   store.bannerUrl   wide promo image; without it a themed gradient shows
 *   store.promo       short announcement / daily discount line
 *   store.tagline     one line that sells the shop; falls back to a generic line
 *   store.instagram   IG handle or full URL, for an "Order via Instagram" button
 *
 * Identity (name, link, address, description) lives in StoreHeader and is not
 * repeated here on purpose.
 */
export default function StoreBanner({ store }) {
  const theme = STORE_THEMES[store?.theme] || STORE_THEMES.warm;
  const bannerUrl = store?.bannerUrl || store?.banner || null;
  const [imgOk, setImgOk] = useState(true);
  const promo = store?.promo || store?.promoText || null;
  const tagline = store?.tagline || `Pesan langsung dari ${store?.name || 'toko ini'}.`;

  return (
    <section data-tour="banner"
      className="relative isolate overflow-hidden rounded-[32px] border border-line"
      style={{ ['--accent']: theme.accent }}
      aria-label={`Banner ${store?.name || ''}`}
    >
      {/* Background: seller image, or a themed gradient when there is none */}
      {bannerUrl && imgOk ? (
        <img
          src={bannerUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setImgOk(false)}
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{ background: `linear-gradient(120deg, ${theme.accent} 0%, ${theme.glow} 100%)` }}
          aria-hidden="true"
        />
      )}

      {/* Dark scrim so text stays readable on any image or colour */}
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(90deg, rgba(20,18,15,0.78) 0%, rgba(20,18,15,0.45) 45%, rgba(20,18,15,0.15) 100%)' }}
        aria-hidden="true"
      />

      <div className="relative flex min-h-[300px] flex-col justify-between gap-6 p-7 sm:min-h-[380px] sm:p-10">
        {/* Top: daily discount / announcement strip */}
        <div className="flex">
          {promo && (
            <span
              className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(0,0,0,0.6)] backdrop-blur-sm"
              style={{ backgroundColor: theme.accent }}
            >
              <Megaphone className="h-4 w-4" />
              {promo}
            </span>
          )}
        </div>

        {/* Bottom: tagline and the browse button */}
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <h2
            className="max-w-2xl text-[30px] font-medium leading-[1.08] tracking-[-0.025em] text-white drop-shadow-[0_2px_14px_rgba(0,0,0,0.55)] sm:text-[44px]"
            style={display}
          >
            {tagline}
          </h2>

          {/* Orders go through the cart and checkout (so they are recorded), so the banner sends buyers to the menu */}
          <button
            type="button"
            onClick={() => document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="group inline-flex h-12 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-[#FAF7F0] px-6 text-sm font-semibold text-[#1C1A17] shadow-[0_10px_24px_-10px_rgba(0,0,0,0.6)] transition hover:-translate-y-0.5 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:hover:translate-y-0 md:self-auto"
          >
            Lihat menu
            <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-0.5" />
          </button>
        </div>
      </div>
    </section>
  );
}