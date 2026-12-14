import React, { useRef, useState } from 'react';
import {
  Check,
  UtensilsCrossed,
  Coffee,
  Shirt,
  Smartphone,
  Sparkles,
  Heart,
  Home,
  Baby,
  Gamepad2,
  Dumbbell,
  Car,
  Wrench,
  Package,
} from 'lucide-react';

const display = { fontFamily: "'Inter Tight', 'Inter', sans-serif" };

const HEADER_GRADIENT = 'linear-gradient(100deg, #D4A338 0%, #E0935A 38%, #C85A4B 68%, #B85C6E 100%)';
const SELECTED_GRADIENT = 'linear-gradient(135deg, #D4A338 0%, #C85A4B 55%, #B85C6E 100%)';

// The marketplace taxonomy. One source of truth: swap these for your real categories.
// depth = how many px the bubble shifts with the cursor (kept small so neighbours never bump).
const CATEGORIES = [
  { label: 'Makanan', icon: UtensilsCrossed, depth: 10 },
  { label: 'Minuman', icon: Coffee, depth: 6 },
  { label: 'Fashion & Pakaian', icon: Shirt, depth: 12 },
  { label: 'Elektronik', icon: Smartphone, depth: 8 },
  { label: 'Kecantikan & Perawatan', icon: Sparkles, depth: 11 },
  { label: 'Kesehatan', icon: Heart, depth: 6 },
  { label: 'Rumah Tangga', icon: Home, depth: 9 },
  { label: 'Ibu & Anak', icon: Baby, depth: 12 },
  { label: 'Hobi & Koleksi', icon: Gamepad2, depth: 7 },
  { label: 'Olahraga', icon: Dumbbell, depth: 10 },
  { label: 'Otomotif', icon: Car, depth: 8 },
  { label: 'Jasa', icon: Wrench, depth: 12 },
  { label: 'Lainnya', icon: Package, depth: 7 },
];

// Small fixed vertical offsets so the cluster reads as loose bubbles, not a grid.
const OFFSETS = [0, -7, 5, -3, 7, -6, 3, 6, -5, 2, -7, 5, -2];

export default function OnboardingCategories({ initial = [], saving = false, onComplete, onSkip }) {
  const [selected, setSelected] = useState(() => new Set(initial));
  const rootRef = useRef(null);
  const raf = useRef(0);

  const toggle = (label) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(label) ? next.delete(label) : next.add(label);
      return next;
    });
  };

  // Cursor parallax: normalized -1..1 offset stored as CSS vars, no React re-render.
  const handleMove = (e) => {
    const el = rootRef.current;
    if (!el) return;
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      el.style.setProperty('--mx', nx.toFixed(3));
      el.style.setProperty('--my', ny.toFixed(3));
    });
  };

  const count = selected.size;

  return (
    <div
      ref={rootRef}
      onMouseMove={handleMove}
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-page px-4 py-12 text-ink"
      style={{ ['--mx']: 0, ['--my']: 0 }}
    >
      <style>{`
        @keyframes onb-pop { from { opacity: 0; transform: scale(0.5) translateY(20px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes onb-wiggleA { 0%,100% { transform: translate(0,0) rotate(0deg); } 25% { transform: translate(2px,-3px) rotate(0.6deg); } 50% { transform: translate(-1px,-4px) rotate(-0.4deg); } 75% { transform: translate(-2px,-1px) rotate(0.3deg); } }
        @keyframes onb-wiggleB { 0%,100% { transform: translate(0,0) rotate(0deg); } 30% { transform: translate(-2px,-3px) rotate(-0.6deg); } 65% { transform: translate(2px,-2px) rotate(0.5deg); } }
        @keyframes onb-wiggleC { 0%,100% { transform: translate(0,0) rotate(0deg); } 40% { transform: translate(1px,3px) rotate(0.5deg); } 70% { transform: translate(-2px,1px) rotate(-0.5deg); } }
        @keyframes onb-breathe { 0%,100% { opacity: 0.5; transform: scale(1); } 50% { opacity: 0.85; transform: scale(1.1); } }
      `}</style>

      {/* Breathing warm glows behind everything */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-[10%] top-[20%] h-[480px] w-[480px] rounded-full blur-3xl motion-reduce:![animation:none]" style={{ background: 'radial-gradient(closest-side, rgba(212,163,56,0.30), transparent)', animation: 'onb-breathe 7s ease-in-out infinite' }} />
        <div className="absolute right-[8%] top-[38%] h-[520px] w-[520px] rounded-full blur-3xl motion-reduce:![animation:none]" style={{ background: 'radial-gradient(closest-side, rgba(200,90,75,0.26), transparent)', animation: 'onb-breathe 9s ease-in-out 1s infinite' }} />
        <div className="absolute bottom-[4%] left-[38%] h-[420px] w-[420px] rounded-full blur-3xl motion-reduce:![animation:none]" style={{ background: 'radial-gradient(closest-side, rgba(184,92,110,0.22), transparent)', animation: 'onb-breathe 8s ease-in-out 0.5s infinite' }} />
      </div>

      {/* Header */}
      <div className="relative z-20 w-full max-w-2xl text-center">
        <h1 className="text-[42px] font-medium leading-[1.05] tracking-[-0.03em] sm:text-[64px]" style={display}>
          Pilih{' '}
          <span className="inline-block bg-clip-text pb-[0.12em] -mb-[0.12em] text-transparent" style={{ backgroundImage: HEADER_GRADIENT }}>
            segmenmu!
          </span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
          Pilih semua kategori yang kamu jual.
        </p>
      </div>

      {/* Compact bubble cluster: big pills, gaps just wide enough to wiggle */}
      <div className="relative z-10 mt-10 flex max-w-[1180px] flex-wrap justify-center gap-x-3 gap-y-5 sm:mt-14 sm:gap-x-5 sm:gap-y-6">
        {CATEGORIES.map(({ label, icon: Icon, depth }, i) => {
          const on = selected.has(label);
          const wiggle = ['onb-wiggleA', 'onb-wiggleB', 'onb-wiggleC'][i % 3];
          const wiggleDur = 3.2 + (i % 4) * 0.55;
          return (
            // parallax layer
            <div
              key={label}
              className="relative hover:z-20"
              style={{
                transform: `translate(calc(var(--mx) * ${depth}px), calc(var(--my) * ${depth}px + ${OFFSETS[i % OFFSETS.length]}px))`,
                transition: 'transform 0.35s ease-out',
              }}
            >
              {/* micro wiggle */}
              <div style={{ animation: `${wiggle} ${wiggleDur}s ease-in-out ${i * 0.17}s infinite` }} className="motion-reduce:![animation:none]">
                {/* pop-in */}
                <div style={{ animation: `onb-pop 0.6s cubic-bezier(0.34,1.56,0.64,1) ${i * 50}ms both` }} className="motion-reduce:![animation:none]">
                  <button
                    type="button"
                    onClick={() => toggle(label)}
                    aria-pressed={on}
                    className={`group inline-flex items-center gap-2.5 rounded-full border px-4 py-3 text-base font-semibold backdrop-blur-xl transition-[transform,background-color,border-color] duration-200 hover:scale-[1.06] active:scale-95 sm:gap-4 sm:px-8 sm:py-5 sm:text-xl ${
                      on
                        ? 'border-transparent text-white shadow-[0_20px_44px_-16px_rgba(200,90,75,0.75)]'
                        : 'border-ink/12 bg-ink/[0.05] text-ink shadow-[0_12px_32px_-20px_rgba(0,0,0,0.55)] hover:border-ink/25 hover:bg-ink/[0.09] dark:border-white/12 dark:bg-white/[0.06] dark:hover:border-white/25 dark:hover:bg-white/[0.12]'
                    }`}
                    style={on ? { backgroundImage: SELECTED_GRADIENT } : undefined}
                  >
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors sm:h-12 sm:w-12 ${
                        on ? 'bg-white/25 text-white' : 'bg-ink/[0.06] text-muted group-hover:text-ink dark:bg-white/10'
                      }`}
                    >
                      {on ? <Check className="h-4 w-4 sm:h-6 sm:w-6" strokeWidth={2.4} /> : <Icon className="h-4 w-4 sm:h-6 sm:w-6" strokeWidth={1.9} />}
                    </span>
                    {label}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Actions */}
      <div className="relative z-20 mt-12 flex flex-col items-center gap-4 sm:mt-14">
        <button
          type="button"
          disabled={count === 0 || saving}
          onClick={() => onComplete?.(Array.from(selected))}
          className="inline-flex items-center justify-center gap-2 rounded-full px-9 py-4 text-lg font-semibold text-white shadow-[0_18px_40px_-14px_rgba(200,90,75,0.75)] transition hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4A7C9B] motion-reduce:hover:translate-y-0"
          style={{ backgroundImage: SELECTED_GRADIENT }}
        >
          {saving ? 'Menyimpan...' : count > 0 ? `Lanjut dengan ${count} kategori` : 'Pilih minimal satu'}
        </button>
        <button
          type="button"
          onClick={onSkip}
          disabled={saving}
          className="text-sm font-medium text-muted underline underline-offset-4 transition hover:text-ink disabled:opacity-40"
        >
          Lewati dulu
        </button>
      </div>
    </div>
  );
}