import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Sparkles, Package, Check, AtSign } from 'lucide-react';
import StoreHeader from './StoreHeader.jsx';
import StoreBanner, { STORE_THEMES } from './StoreBanner.jsx';

const display = { fontFamily: "'Inter Tight', 'Inter', sans-serif" };
const GRADIENT = 'linear-gradient(135deg, #D4A338 0%, #C85A4B 55%, #B85C6E 100%)';
const TEXT_GRADIENT = 'linear-gradient(100deg, #D4A338 0%, #E0935A 38%, #C85A4B 68%, #B85C6E 100%)';

// Tour steps. target = the part of the storefront preview that gets highlighted (null = no highlight).
const STEPS = [
  { id: 'welcome', target: null },
  { id: 'header', target: '[data-tour="header"]' },
  { id: 'channels', target: '[data-tour="channels"]' },
  { id: 'banner', target: '[data-tour="banner"]' },
  { id: 'products', target: '[data-tour="products"]' },
];

const PAD = 10; // breathing room around the highlighted part
const TIP_W = 400;

// Same WhatsApp link logic as the storefront, so the preview matches what buyers see.
function toWhatsAppUrl(phone, name) {
  if (!phone) return null;
  const digits = String(phone).replace(/\D/g, '');
  const wa = digits.startsWith('0') ? `62${digits.slice(1)}` : digits.startsWith('8') ? `62${digits}` : digits;
  return `https://wa.me/${wa}?text=${encodeURIComponent(`Halo ${name}, saya melihat etalase Anda di By dan ingin bertanya.`)}`;
}

const inputCls =
  'w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-sm text-[#FAF7F0] placeholder:text-[#B7B09E]/70 outline-none transition focus:border-[#D4A338]/70 focus:ring-2 focus:ring-[#D4A338]/25';

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between text-xs font-semibold text-[#DED6C1]">
        {label}
        {hint && <span className="font-normal text-[#B7B09E]">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

/**
 * First-time shop setup, as a guided tutorial over a live preview of the seller's storefront.
 * Each step dims the page except one part (header, banner, order buttons, products) and shows
 * the input for that part in a card beside it, with Kembali / Lanjut.
 *
 * Props:
 *   store      the seller's store (name, slug, phone, address, and any saved fields)
 *   saving     bool, disables the final buttons while saving
 *   onFinish   (fields, { addProduct }) => void   fields are trimmed, empty -> null
 *   onSkip     () => void
 */
export default function ShopSetupTour({ store, saving = false, onFinish, onSkip }) {
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState({
    description: store?.description || '',
    address: store?.address || '',
    theme: store?.theme || 'warm',
    tagline: store?.tagline || '',
    promo: store?.promo || '',
    instagram: (store?.instagram || '').replace(/^@/, ''),
  });
  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }));

  const previewRef = useRef(null);
  const tipRef = useRef(null);
  const [rect, setRect] = useState(null);
  const [tipH, setTipH] = useState(320);
  const [vp, setVp] = useState({ w: typeof window !== 'undefined' ? window.innerWidth : 1280, h: typeof window !== 'undefined' ? window.innerHeight : 800 });
  const isMobile = vp.w < 768;

  const current = STEPS[step];
  const last = step === STEPS.length - 1;

  // Measure the highlighted part in viewport coordinates
  const measure = useCallback(() => {
    setVp({ w: window.innerWidth, h: window.innerHeight });
    const el = current.target && previewRef.current?.querySelector(current.target);
    if (!el) return setRect(null);
    const r = el.getBoundingClientRect();
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [current.target]);

  // On each step, scroll the target near the top so the card fits below it
  useEffect(() => {
    const el = current.target && previewRef.current?.querySelector(current.target);
    const top = el ? window.scrollY + el.getBoundingClientRect().top - (window.innerWidth < 768 ? 16 : 40) : 0;
    window.scrollTo({ top: Math.max(0, top), behavior: reduce ? 'auto' : 'smooth' });
    measure();
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the highlight glued to the target while scrolling, resizing, or as content changes
  useEffect(() => {
    let raf = 0;
    const onChange = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    window.addEventListener('scroll', onChange, { passive: true });
    window.addEventListener('resize', onChange);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onChange);
      window.removeEventListener('resize', onChange);
    };
  }, [measure]);

  useLayoutEffect(() => {
    measure();
  }, [draft, measure]);

  useLayoutEffect(() => {
    if (tipRef.current) setTipH(tipRef.current.offsetHeight);
  }, [step, draft.promo, rect]);

  // Keyboard: Enter/Right = next, Left = back, Esc = skip
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowRight' && !last) setStep((s) => s + 1);
      if (e.key === 'ArrowLeft' && step > 0) setStep((s) => s - 1);
      if (e.key === 'Escape') onSkip?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, last, onSkip]);

  const fields = () => {
    const clean = (v) => (v || '').trim() || null;
    return {
      description: clean(draft.description),
      address: clean(draft.address),
      theme: draft.theme || null,
      tagline: clean(draft.tagline),
      promo: clean(draft.promo),
      instagram: clean(draft.instagram) ? `@${draft.instagram.trim().replace(/^@/, '')}` : null,
    };
  };

  // What the preview renders: the store plus the draft (empty strings fall back to defaults)
  const f = fields();
  const previewStore = {
    ...store,
    description: f.description || undefined,
    address: f.address || undefined,
    theme: f.theme,
    tagline: f.tagline || undefined,
    promo: f.promo || undefined,
    instagram: f.instagram || undefined,
  };
  const waUrl = toWhatsAppUrl(store?.phone, store?.name);

  // Card position: below the highlight, else above, else pinned; bottom sheet on phones; centred when nothing is highlighted
  let tipStyle;
  if (!rect) {
    // Centred with plain numbers: a CSS transform here would be overwritten by the pop-in animation
    const w = Math.min(TIP_W + 40, vp.w - 32);
    tipStyle = { top: Math.max(16, (vp.h - tipH) / 2), left: (vp.w - w) / 2, width: w };
  } else if (isMobile) {
    tipStyle = { left: 12, right: 12, bottom: 12 };
  } else {
    const below = rect.top + rect.height + PAD + 16;
    let top = below + tipH <= vp.h - 16 ? below : rect.top - PAD - 16 - tipH;
    if (top < 16) top = Math.max(16, vp.h - tipH - 16);
    const left = Math.min(Math.max(16, rect.left), vp.w - TIP_W - 16);
    tipStyle = { top, left, width: TIP_W };
  }

  const holeStyle = rect
    ? { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }
    : { top: vp.h / 2, left: vp.w / 2, width: 0, height: 0 };

  return (
    <div className="min-h-screen bg-page text-ink">
      <style>{`
        @keyframes tour-in { from { opacity: 0; transform: translateY(12px) scale(0.96); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes tour-ring { 0%,100% { box-shadow: 0 0 0 0 rgba(212,163,56,0.45); } 50% { box-shadow: 0 0 0 8px rgba(212,163,56,0); } }
      `}</style>

      {/* Live storefront preview (non-interactive during the tour) */}
      <div ref={previewRef} className="mx-auto max-w-6xl space-y-6 px-4 pb-[70vh] pt-8 sm:px-6 lg:px-8" aria-hidden="true">
        <StoreHeader store={previewStore} whatsappUrl={waUrl} />
        <StoreBanner store={previewStore} />
        <section data-tour="products" className="rounded-[32px] border border-dashed border-line bg-card/60 p-6">
          <p className="mb-4 text-sm font-semibold text-muted">Produkmu akan tampil di sini</p>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="rounded-2xl border border-line bg-page p-3">
                <div className="mb-3 aspect-square rounded-xl bg-line/70" />
                <div className="mb-2 h-2.5 w-3/4 rounded-full bg-line" />
                <div className="h-2.5 w-1/3 rounded-full bg-line" />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Click blocker so the preview can't be used mid-tour */}
      <div className="fixed inset-0 z-30" />

      {/* Spotlight: a hole with a huge shadow dims everything else */}
      <div
        className="pointer-events-none fixed z-40 rounded-[40px] transition-all duration-500 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none"
        style={{ ...holeStyle, boxShadow: '0 0 0 200vmax rgba(14,12,10,0.74)' }}
      >
        {rect && (
          <div
            className="absolute inset-0 rounded-[40px] border-2 border-[#D4A338]/80 motion-reduce:![animation:none]"
            style={{ animation: 'tour-ring 2.2s ease-in-out infinite' }}
          />
        )}
      </div>

      {/* Tutorial card */}
      <div
        key={step}
        ref={tipRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        className="fixed z-50 rounded-[28px] border border-white/10 bg-[#1C1A17]/95 p-5 text-[#FAF7F0] shadow-[0_30px_70px_-20px_rgba(0,0,0,0.8)] backdrop-blur-xl transition-[top,left] duration-500 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:![animation:none] sm:p-6"
        style={{ ...tipStyle, animation: 'tour-in 0.45s cubic-bezier(0.34,1.56,0.64,1) both' }}
      >
        {/* Progress */}
        <div className="mb-4 flex items-center justify-between">
          <span className="text-xs font-semibold text-[#B7B09E]">
            Langkah {step + 1} dari {STEPS.length}
          </span>
          <div className="flex gap-1.5">
            {STEPS.map((s, i) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all duration-300 ${i === step ? 'w-6' : 'w-1.5 bg-white/20'}`}
                style={i <= step ? { backgroundImage: GRADIENT } : undefined}
              />
            ))}
          </div>
        </div>

        {current.id === 'welcome' && (
          <>
            <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl text-white" style={{ backgroundImage: GRADIENT }}>
              <Sparkles className="h-5 w-5" />
            </span>
            <h2 id="tour-title" className="text-[28px] font-medium leading-tight tracking-[-0.02em]" style={display}>
              Ayo siapkan{' '}
              <span className="bg-clip-text text-transparent" style={{ backgroundImage: TEXT_GRADIENT }}>
                tokomu!
              </span>
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#DED6C1]">
              Di belakang ini adalah pratinjau etalase {store?.name}. Kami akan tunjukkan bagian-bagian pentingnya satu per satu. Cuma
              butuh satu menit.
            </p>
          </>
        )}

        {current.id === 'header' && (
          <>
            <h2 id="tour-title" className="text-xl font-medium tracking-[-0.01em]" style={display}>
              Kenalkan tokomu
            </h2>
            <p className="mt-1 text-sm text-[#DED6C1]">Bagian atas ini yang pertama dilihat pembeli.</p>
            <div className="mt-4 space-y-3">
              <Field label="Deskripsi toko" hint={`${draft.description.length}/160`}>
                <textarea
                  rows={2}
                  maxLength={160}
                  value={draft.description}
                  onChange={set('description')}
                  placeholder="Contoh: Pizza rumahan dengan bahan segar, dipanggang setiap hari."
                  className={`${inputCls} resize-none`}
                />
              </Field>
              <Field label="Alamat">
                <input value={draft.address} onChange={set('address')} placeholder="Jl. Contoh No. 1, Kota" className={inputCls} />
              </Field>
            </div>
          </>
        )}

        {current.id === 'banner' && (
          <>
            <h2 id="tour-title" className="text-xl font-medium tracking-[-0.01em]" style={display}>
              Banner tokomu
            </h2>
            <p className="mt-1 text-sm text-[#DED6C1]">Pilih warna, lalu tulis satu kalimat yang menjual.</p>
            <div className="mt-4 space-y-3">
              <div>
                <span className="mb-2 block text-xs font-semibold text-[#DED6C1]">Tema warna</span>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(STORE_THEMES).map(([key, t]) => {
                    const on = draft.theme === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setDraft((d) => ({ ...d, theme: key }))}
                        aria-pressed={on}
                        title={t.label}
                        className={`flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 text-xs font-semibold transition ${
                          on ? 'border-[#D4A338]/80 bg-white/10' : 'border-white/10 hover:border-white/30'
                        }`}
                      >
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-full"
                          style={{ background: `linear-gradient(135deg, ${t.accent}, ${t.glow})` }}
                        >
                          {on && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
                        </span>
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <Field label="Tagline" hint={`${draft.tagline.length}/70`}>
                <input
                  maxLength={70}
                  value={draft.tagline}
                  onChange={set('tagline')}
                  placeholder={`Pesan langsung dari ${store?.name || 'tokomu'}.`}
                  className={inputCls}
                />
              </Field>
              <Field label="Promo harian" hint="opsional">
                <input
                  maxLength={60}
                  value={draft.promo}
                  onChange={set('promo')}
                  placeholder="Contoh: Gratis es teh tiap beli 2 pizza"
                  className={inputCls}
                />
              </Field>
            </div>
          </>
        )}

        {current.id === 'channels' && (
          <>
            <h2 id="tour-title" className="text-xl font-medium tracking-[-0.01em]" style={display}>
              Kontak tokomu
            </h2>
            <p className="mt-1 text-sm text-[#DED6C1]">
              {waUrl
                ? 'Pembeli bisa chat kamu lewat WhatsApp untuk bertanya. Pesanan tetap lewat keranjang, jadi semuanya tercatat di dashboard-mu. Punya Instagram? Tambahkan di sini.'
                : 'Tambahkan Instagram supaya pembeli bisa mengenal tokomu lebih jauh.'}
            </p>
            <div className="mt-4">
              <Field label="Instagram" hint="opsional">
                <div className="relative">
                  <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#B7B09E]" />
                  <input
                    value={draft.instagram}
                    onChange={(e) => setDraft((d) => ({ ...d, instagram: e.target.value.replace(/^@/, '') }))}
                    placeholder="namatokomu"
                    className={`${inputCls} pl-9`}
                  />
                </div>
              </Field>
            </div>
          </>
        )}

        {current.id === 'products' && (
          <>
            <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl text-white" style={{ backgroundImage: GRADIENT }}>
              <Package className="h-5 w-5" />
            </span>
            <h2 id="tour-title" className="text-xl font-medium tracking-[-0.01em]" style={display}>
              Tokomu sudah siap
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[#DED6C1]">
              Satu langkah lagi: tambahkan produk pertamamu di sini, supaya pembeli punya sesuatu untuk dipesan.
            </p>
          </>
        )}

        {/* Buttons */}
        <div className="mt-6 flex items-center justify-between gap-3">
          {step === 0 ? (
            <button type="button" onClick={onSkip} className="text-sm font-medium text-[#B7B09E] underline-offset-4 transition hover:text-[#FAF7F0] hover:underline">
              Lewati, atur nanti
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              disabled={saving}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/15 px-4 text-sm font-semibold text-[#FAF7F0] transition hover:bg-white/10 disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali
            </button>
          )}

          {last ? (
            <div className="flex flex-col items-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => onFinish?.(fields(), { addProduct: true })}
                className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-semibold text-white shadow-[0_14px_30px_-12px_rgba(200,90,75,0.8)] transition hover:-translate-y-0.5 disabled:opacity-50"
                style={{ backgroundImage: GRADIENT }}
              >
                {saving ? (
                  'Menyimpan...'
                ) : (
                  <>
                    <span className="sm:hidden">Tambah produk</span>
                    <span className="hidden sm:inline">Tambah produk pertama</span>
                  </>
                )}
                {!saving && <ArrowRight className="h-4 w-4" />}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => onFinish?.(fields(), { addProduct: false })}
                className="text-xs font-medium text-[#B7B09E] underline-offset-4 transition hover:text-[#FAF7F0] hover:underline disabled:opacity-40"
              >
                Nanti saja, ke dashboard
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-sm font-semibold text-white shadow-[0_12px_26px_-12px_rgba(200,90,75,0.8)] transition hover:-translate-y-0.5"
              style={{ backgroundImage: GRADIENT }}
            >
              {step === 0 ? 'Mulai' : 'Lanjut'}
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}