// Full landing page, light and dark mode. Colors that flip come from CSS variables (see index.css and tailwind.config.js):
//   bg-page, text-ink, text-muted, bg-card, border-line, bg-brand, text-brand-ink. Palette below is the light scheme:
//   White #FAF7F0 (page)     Grey 5 #EBE2CC (cards)    Grey 4 #DED6C1 (borders)
//   Black 1 #1C1A17 (text)   Grey 1 #6E685F (muted)    Primary #4A443B (buttons)   Black 3 #33302B (hover)   Info #4A7C9B (focus)
// Fonts: Inter Tight (headings, weight 500, tight tracking) and Inter (body). Self-hosted via @fontsource,
//   imported once at the top of src/main.jsx (no Google Fonts request).
// Buttons use your real routes: /pizza-gaza, /seller/login, /seller/register, /seller/dashboard (switches on isAuthenticated).
// Section copy below is placeholder text. Replace it with your own.

import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ThemeToggle from '../components/atoms/ThemeToggle.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import {
  Globe, Truck, Building2, MessageCircle, Gift, Tent, Users,
  CalendarDays, Coffee, Clock, Repeat, Store, MapPin, TrendingUp, Sparkles,
  Bike, Bell, Mail, Map, Star, BarChart3, Link2, Copy, Check, UserPlus, Send, Plus,
} from 'lucide-react';


// Hero background video: put your file at frontend/public/hero.webm (or change the path here).
// If the file is missing or fails to load, the hero falls back to the cream gradient automatically.
const HERO_VIDEO = "/hero.webm";
const HERO_POSTER = "/hero-poster.webp";
const VIDEO_IS_DARK = true; // true = cream text over dark footage, false = dark text over light footage

// Logo file lives at frontend/public/shoplogo.png (served from the site root, no import needed).
const LOGO_SRC = "/shoplogo.png";
// Dark mode logo, same folder: frontend/public/shoplogowhite.png
const LOGO_DARK_SRC = "/shoplogowhite.png";

// Shows the light logo in light mode and the dark-mode logo in dark mode (pure CSS, no flash).
function Logo({ className, white = false }) {
  // white: force the white logo (used while the nav sits transparent over the dark hero video)
  if (white) return <img src={LOGO_DARK_SRC} alt="By" className={className} />;
  return (
    <>
      <img src={LOGO_SRC} alt="By" className={`${className} dark:hidden`} />
      <img src={LOGO_DARK_SRC} alt="By" className={`${className} hidden dark:block`} />
    </>
  );
}

const display = { fontFamily: "'Inter Tight', 'Inter', sans-serif" };
const body = { fontFamily: "'Inter', system-ui, sans-serif" };

const container = "mx-auto w-full max-w-[1420px] px-5 lg:px-10";

const pillBase =
  "inline-flex items-center justify-center whitespace-nowrap rounded-full font-bold transition " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4A7C9B]";
const pillSolid = "bg-brand text-brand-ink hover:bg-brand-hover";
const pillOutline = "border-2 border-brand text-brand hover:bg-card";
const hoverLift =
  "transition duration-300 ease-out hover:-translate-y-1.5 hover:scale-[1.02] " +
  "hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_1px_2px_rgba(110,104,95,0.22),0_4px_8px_rgba(110,104,95,0.16),0_12px_20px_rgba(183,176,158,0.55),0_28px_48px_-6px_rgba(183,176,158,0.75)] " +
  "motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:hover:scale-100";

const NAV = [
  { label: "Mengapa Kami", href: "#features", menu: true },
  { label: "Solusi Kami", href: "#products", menu: true },
];
const STORIES = [
  {
    tag: "Warung & rumahan",
    title: "Mulai dari dapurmu sendiri.",
    text: "Cukup HP dan satu tautan toko. Pesanan masuk langsung ke WhatsApp, tanpa perlu sewa tempat.",
    video: "/videobar1.webm",
    videoFallback: "/videobar1.mp4", // for browsers that can't play WebM
  },
  {
    tag: "Usaha berkembang",
    title: "Pesanan ramai, tetap rapi.",
    text: "Menu, stok, dan pesanan masuk tertata di satu dashboard, jadi tidak ada yang terlewat.",
    video: "/videobar2.webm",
    videoFallback: "/videobar2.mp4", // for browsers that can't play WebM
  },
  {
    tag: "Kafe & perusahaan",
    title: "Putuskan dengan data.",
    text: "Lihat jam ramai, menu terlaris, dan tren omzet untuk menentukan langkah berikutnya.",
    video: "/videobar3.webm",
    videoFallback: "/videobar3.mp4", // for browsers that can't play WebM
  },
];
// Footer columns. Only real destinations: on-page anchors, live routes, email and LinkedIn.
const LINKEDIN_URL = "https://www.linkedin.com/company/resync-integrated/";
const FOOTER_COLS = [
  {
    title: "Produk",
    links: [
      { label: "Fitur", href: "#features" },
      { label: "Solusi", href: "#products" },
      { label: "Pertanyaan umum", href: "#faq" },
    ],
  },
  {
    title: "Mulai",
    links: [
      { label: "Masuk", to: "/seller/login" },
      { label: "Buka toko", to: "/seller/register" },
    ],
  },
  {
    title: "Kontak",
    links: [
      { label: "support@resync.com", href: "mailto:support@resync.com" },
      { label: "LinkedIn", href: LINKEDIN_URL, external: true },
    ],
  },
];

// True while the element is on (or near) the screen. Used to pause animations and videos that
// nobody can see, so they cost nothing until scrolled to. Falls back to "always on" in old browsers.
function useOnScreen(rootMargin = "150px 0px") {
  const ref = useRef(null);
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setOnScreen(true);
      return;
    }
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);
  return [ref, onScreen];
}

// Story video that downloads nothing until it is first scrolled near, then plays only while visible.
function LazyStoryVideo({ src, fallback, className }) {
  const [ref, onScreen] = useOnScreen("300px 0px");
  const [load, setLoad] = useState(false);

  useEffect(() => {
    if (onScreen) setLoad(true);
  }, [onScreen]);

  // <source> tags added after mount are not picked up on their own, so load them once explicitly.
  // (This must run before the play/pause effect below: calling load() cancels a pending play().)
  useEffect(() => {
    if (load && ref.current) ref.current.load();
  }, [load, ref]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !load) return;
    if (onScreen) v.play().catch(() => {});
    else v.pause();
  }, [load, onScreen, ref]);

  return (
    <video ref={ref} className={className} muted loop playsInline preload="none" aria-hidden="true">
      {load && <source src={src} type="video/webm" />}
      {load && fallback && <source src={fallback} type="video/mp4" />}
    </video>
  );
}

// Smooth-scrolls to an on-page section (href like "#features"). Other links behave normally.
function scrollToSection(e, href) {
  if (!href || href === "#" || !href.startsWith("#")) return;
  const el = document.getElementById(href.slice(1));
  if (!el) return;
  e.preventDefault();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

function Pill({ variant = "solid", size = "md", className = "", to, ...props }) {
  const sizes = { md: "h-11 px-6 text-base", lg: "h-14 px-[26px] text-lg" };
  const variants = {
    solid: pillSolid,
    outline: pillOutline,
    videoSolid: "bg-[#FAF7F0] text-[#1C1A17] hover:bg-[#EBE2CC]",
    videoOutline: "border-2 border-[#FAF7F0] text-[#FAF7F0] hover:bg-[#FAF7F0]/10",
  };
  const cls = `${pillBase} ${variants[variant]} ${sizes[size]} ${className}`;
  // Pass `to` for in-app routes (React Router), or `href` for plain anchors.
  return to ? <Link to={to} className={cls} {...props} /> : <a className={cls} {...props} />;
}

function Heading({ children, className = "" }) {
  return (
    <h2
      className={`text-[32px] font-medium leading-[1.1] tracking-[-0.03em] md:text-[48px] ${className}`}
      style={display}
    >
      {children}
    </h2>
  );
}

function Card({ children, className = "" }) {
  return (
    <div className={`rounded-3xl border border-line bg-card p-8 text-ink ${className}`}>
      {children}
    </div>
  );
}

// Stand-in for an image or video. Swap for <img className="h-full w-full object-cover" />.
function Media({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-2xl bg-[radial-gradient(70%_80%_at_70%_40%,#B7B09E_0%,#DED6C1_70%)] ${className}`}
    />
  );
}

function Section({ id, children, className = "" }) {
  return (
    <section id={id} className={`scroll-mt-[96px] py-20 lg:py-28 ${className}`}>
      <div className={container}>{children}</div>
    </section>
  );
}

// Story cards: the three images join into one continuous panel (no gaps, outer corners rounded),
// with each title under its own image. The hovered column grows, the other two shrink (desktop).
// Stacked as separate rounded images on mobile.
function StoryRow() {
  const [active, setActive] = useState(null); // index of the hovered column, null = none
  const last = STORIES.length - 1;

  return (
    <div className="flex flex-col gap-6 md:flex-row md:gap-0" onMouseLeave={() => setActive(null)}>
      {STORIES.map((s, i) => (
        <div
          key={s.tag}
          onMouseEnter={() => setActive(i)}
          style={{ flexGrow: active === i ? 1.8 : 1 }}
          className="group flex min-w-0 flex-col gap-5 md:basis-0 transition-[flex-grow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        >
          {/* Image panel. Replace <Media /> with <img className="h-full w-full object-cover" /> */}
          <div
            className={
              "h-[320px] overflow-hidden rounded-3xl md:h-[440px] " +
              (i === 0 ? "md:rounded-r-none " : i === last ? "md:rounded-l-none " : "md:rounded-none ")
            }
          >
            {(() => {
              const fx =
                "h-full w-full transition duration-500 ease-out " +
                "group-hover:brightness-105 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100";
              // Each story can have a `video` or an `img` (files in frontend/public/); otherwise the placeholder shows.
              if (s.video)
                // WebM first (smaller); the browser falls back to MP4 if it can't play WebM.
                // Downloads only when scrolled near, and pauses when off-screen.
                return <LazyStoryVideo src={s.video} fallback={s.videoFallback} className={`${fx} object-cover`} />;
              if (s.img) return <img src={s.img} alt="" loading="lazy" className={`${fx} object-cover`} />;
              return <Media className={`${fx} !rounded-none`} />;
            })()}
          </div>
          <div className={i === 0 ? "md:pr-6" : i === last ? "md:pl-6" : "md:px-6"}>
            <span className="inline-flex rounded-full border border-[#FAF7F0]/20 bg-[#FAF7F0]/[0.06] px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#CFC6B1]">
              {s.tag}
            </span>
            <h3 className="mt-4 text-[26px] font-medium leading-[1.15] tracking-[-0.02em] text-[#FAF7F0] lg:text-[30px]" style={display}>
              {s.title}
            </h3>
            <p className="mt-2 min-h-[56px] max-w-md text-base leading-7 text-[#DED6C1]">{s.text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

// Store preview for the hero panel: mini store tiles drift upward and fade out at the top,
// no box: the tiles float on the dark panel and fade out at the top and bottom edges.
// Hovering pauses the drift, pops the hovered tile out and dims the rest. Three columns at different speeds; hover pauses it.
const STORE_TILES = [
  { type: "product", name: "Pizza Margherita", price: "Rp85.000", shape: "rounded-full", img: "/stock/pizza.jpg" },
  { type: "store", title: "Pizza Gaza", lines: ["Jl. Alam Sutera No. 12", "Buka 10.00 – 22.00", "Antar & ambil sendiri"], img: "/stock/warmshopwide.webp" },
  { type: "cart" },
  { type: "product", name: "Kopi Susu Gula Aren", price: "Rp28.000", shape: "rounded-t-[40%] rounded-b-lg", img: "/stock/kopisusu.jpg" },
  { type: "order", title: "Pesanan #1042", text: "Selesai · Rp113.000" },
  { type: "product", name: "Croissant Mentega", price: "Rp32.000", shape: "rounded-[45%]", img: "/stock/croissant.jpg" },
  { type: "banner", title: "Toko Kuliner", text: "Buka etalase digitalmu hari ini", img: "/stock/warmshopwide.webp" },
  { type: "product", name: "Nasi Goreng Kampung", price: "Rp45.000", shape: "rounded-full", img: "/stock/nasgorkampung.jpeg" },
  { type: "variant" },
];

function StoreTile({ t }) {
  const tile = "rounded-lg bg-[#FAF7F0] p-2.5 shadow-[0_1px_2px_rgba(28,26,23,0.08)]";
  if (t.type === "product")
    return (
      <div className={tile}>
        <div className="mb-2 flex aspect-[4/5] items-center justify-center overflow-hidden rounded-md bg-[#DED6C1]">
          {t.img ? (
            <img src={t.img} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <div className={`h-1/2 w-1/2 bg-[#4A443B] ${t.shape}`} />
          )}
        </div>
        <div className="flex items-start justify-between gap-1 text-[9px] font-bold uppercase leading-tight text-[#1C1A17]">
          <span>{t.name}</span>
          <span className="shrink-0">{t.price}</span>
        </div>
        <div className="mt-2 h-4 rounded-sm bg-[#4A443B] text-center text-[7px] font-bold leading-4 text-[#FAF7F0]">TAMBAH</div>
      </div>
    );
  if (t.type === "store")
    return (
      <div className={tile}>
        {t.img ? (
          <img src={t.img} alt="" loading="lazy" className="mb-2 h-16 w-full rounded-md object-cover" />
        ) : (
          <div className="mb-2 h-16 rounded-md bg-[linear-gradient(135deg,#B7B09E,#6E685F)]" />
        )}
        <p className="text-[9px] font-bold uppercase text-[#1C1A17]">{t.title}</p>
        {t.lines.map((l) => (
          <p key={l} className="text-[8px] leading-snug text-[#6E685F]">{l}</p>
        ))}
      </div>
    );
  if (t.type === "cart")
    return (
      <div className={`${tile} space-y-2`}>
        {[
          { n: "Pizza Pepperoni", img: "/stock/pepperoni.webp" },
          { n: "Es Teh Manis", img: "/stock/estehmanis.webp" },
        ].map(({ n, img }, i) => (
          <div key={n} className="flex gap-2">
            <img src={img} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded bg-[#DED6C1] object-cover" />
            <div className="flex-1 text-[8px] leading-snug">
              <p className="font-bold uppercase text-[#1C1A17]">{n}</p>
              <p className="text-[#6E685F]">Qty: {i + 1}</p>
            </div>
          </div>
        ))}
        <div className="h-4 rounded-sm bg-[#1C1A17] text-center text-[7px] font-bold leading-4 text-[#FAF7F0]">CHECKOUT</div>
      </div>
    );
  if (t.type === "order")
    return (
      <div className={tile}>
        <div className="mb-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-[#4E8752] text-[10px] text-[#4E8752]">✓</div>
        <p className="text-[9px] font-bold text-[#1C1A17]">{t.title}</p>
        <p className="text-[8px] text-[#6E685F]">{t.text}</p>
      </div>
    );
  if (t.type === "banner")
    return (
      <div className="rounded-lg bg-[#1C1A17] p-3">
        {t.img ? (
          <img src={t.img} alt="" loading="lazy" className="mb-2 h-14 w-full rounded-md object-cover" />
        ) : (
          <div className="mb-2 h-14 rounded-md bg-[#33302B]" />
        )}
        <p className="text-[10px] font-bold uppercase text-[#FAF7F0]">{t.title}</p>
        <p className="text-[8px] text-[#B7B09E]">{t.text}</p>
      </div>
    );
  return (
    <div className={tile}>
      <p className="mb-1.5 text-[8px] font-bold uppercase text-[#1C1A17]">Pilih ukuran</p>
      <div className="grid grid-cols-3 gap-1">
        {["S", "M", "L"].map((v, i) => (
          <div key={v} className={`rounded-sm border py-1 text-center text-[8px] ${i === 1 ? "border-[#4A443B] bg-[#4A443B] text-[#FAF7F0]" : "border-[#DED6C1] text-[#6E685F]"}`}>{v}</div>
        ))}
      </div>
    </div>
  );
}

function StorePreview({ className = "" }) {
  const [ref, onScreen] = useOnScreen();
  const columns = [
    { tiles: [0, 1, 2], dur: "34s" },
    { tiles: [3, 4, 5, 6], dur: "44s" },
    { tiles: [7, 8, 0, 4], dur: "38s" },
  ];
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`group relative overflow-hidden ${className}`}
    >
      <style>{`@keyframes store-drift { from { transform: translateY(0); } to { transform: translateY(-50%); } }`}</style>
      <div className="absolute inset-0 flex gap-3 px-4 [mask-image:linear-gradient(to_bottom,transparent_0%,black_35%,black_75%,transparent_100%)]">
        {columns.map((col, ci) => (
          <div key={ci} className={`flex-1 ${ci === 1 ? "-mt-24" : ""}`}>
            {/* Tiles are listed twice so moving up by half loops seamlessly */}
            <div
              className="flex flex-col gap-3 pt-3 group-hover:![animation-play-state:paused] motion-reduce:![animation:none]"
              style={{ animation: `store-drift ${col.dur} linear infinite`, animationPlayState: onScreen ? "running" : "paused" }}
            >
              {[...col.tiles, ...col.tiles].map((ti, k) => (
                <div
                  key={k}
                  className={
                    "relative origin-center transition duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] " +
                    "group-hover:opacity-50 group-hover:saturate-50 " +
                    "hover:z-10 hover:!opacity-100 hover:!saturate-100 hover:scale-[1.12] hover:-translate-y-1 " +
                    "hover:drop-shadow-[0_18px_28px_rgba(28,26,23,0.55)] " +
                    "motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:hover:translate-y-0"
                  }
                >
                  <StoreTile t={STORE_TILES[ti]} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Soft warm light behind the store tiles, as if the shop were lit from inside. Slowly "breathes".
function WarmGlow() {
  const dark = useTheme().theme === 'dark'; // brighter light on the darker dark-mode panel
  const [ref, onScreen] = useOnScreen();
  return (
    <>
      <style>{`
        @keyframes warm-breathe {
          0%   { opacity: 0.25; transform: scale(0.85); }
          100% { opacity: 1;    transform: scale(1.15); }
        }
      `}</style>
      <div
        ref={ref}
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-16 -inset-y-10 rounded-full blur-2xl motion-reduce:![animation:none]"
        style={{
          background:
            dark
              ? "radial-gradient(closest-side, rgba(250,247,240,0.68) 0%, rgba(235,226,204,0.42) 35%, rgba(212,163,56,0.24) 60%, transparent 100%)"
              : "radial-gradient(closest-side, rgba(250,247,240,0.5) 0%, rgba(235,226,204,0.3) 35%, rgba(212,163,56,0.16) 60%, transparent 100%)",
          animation: "warm-breathe 5s ease-in-out infinite alternate",
          animationPlayState: onScreen ? "running" : "paused",
        }}
      />
    </>
  );
}

// Breathing warm lights spread down the whole dark panel, so the background stays alive as you scroll.
// Each light sits at a different height and side and breathes out of step with the others.
const PANEL_GLOWS = [
  { top: "4%", left: "70%", size: 900, delay: "0s" },
  { top: "22%", left: "10%", size: 800, delay: "-2s" },
  { top: "45%", left: "80%", size: 850, delay: "-4s" },
  { top: "68%", left: "20%", size: 800, delay: "-1s" },
  { top: "88%", left: "65%", size: 900, delay: "-3s" },
];

// One breathing light of the dark panel; its animation pauses while it is off-screen.
function PanelGlow({ g, dark }) {
  const [ref, onScreen] = useOnScreen();
  return (
    <div
      ref={ref}
      className="absolute -translate-x-1/2 -translate-y-1/2 motion-reduce:![animation:none]"
      style={{ top: g.top, left: g.left, width: g.size, height: g.size }}
    >
      <div
        className="h-full w-full rounded-full blur-3xl motion-reduce:![animation:none]"
        style={{
          background:
            dark
              ? "radial-gradient(closest-side, rgba(250,247,240,0.48) 0%, rgba(235,226,204,0.3) 30%, rgba(212,163,56,0.2) 55%, transparent 100%)"
              : "radial-gradient(closest-side, rgba(250,247,240,0.34) 0%, rgba(235,226,204,0.2) 30%, rgba(212,163,56,0.14) 55%, transparent 100%)",
          animation: `warm-breathe 6s ease-in-out ${g.delay} infinite alternate`,
          animationPlayState: onScreen ? "running" : "paused",
        }}
      />
    </div>
  );
}

function PanelGlows() {
  const dark = useTheme().theme === 'dark'; // brighter lights on the darker dark-mode panel
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[48px]">
      {PANEL_GLOWS.map((g, i) => (
        <PanelGlow key={i} g={g} dark={dark} />
      ))}
    </div>
  );
}

// Feature bubbles: when scrolled into view, pills pop in upright, fall and stack into a tilted pile, hold, pop out, and loop.
// x/y = where the pill sits in the pile (desktop), r = tilt, order = when it pops in.
// On phones they wrap in tidy rows instead of piling up (the last few are hidden to keep it short).
const BUBBLES = [
  { text: "Toko online sendiri", icon: Globe, bg: "#C85A4B", fg: "#FAF7F0", x: 9, y: 14, r: 0, order: 0 },
  { text: "Kirim ke luar kota", icon: Truck, bg: "#2E241C", fg: "#FAF7F0", x: 16, y: 72, r: 16, order: 6 },
  { text: "Katering kantor", icon: Building2, bg: "#4E8752", fg: "#FAF7F0", x: 21, y: 128, r: 12, order: 3 },
  { text: "Pesanan lewat WhatsApp", icon: MessageCircle, bg: "#FAF7F0", fg: "#1C1A17", x: 25, y: 178, r: 14, order: 9 },
  { text: "Hampers Lebaran", icon: Gift, bg: "#6E4E86", fg: "#FAF7F0", x: 32, y: 66, r: -24, order: 2 },
  { text: "Jualan di bazar", icon: Tent, bg: "#DED6C1", fg: "#1C1A17", x: 40, y: 14, r: 0, order: 11 },
  { text: "Pembeli baru", icon: Users, bg: "#1C1A17", fg: "#FAF7F0", x: 44, y: 96, r: 24, order: 5 },
  { text: "Pre-order menu spesial", icon: CalendarDays, bg: "#3F7A5E", fg: "#FAF7F0", x: 58, y: 126, r: -6, order: 1 },
  { text: "Titip jual di kafe", icon: Coffee, bg: "#4A7C9B", fg: "#FAF7F0", x: 58, y: 66, r: -8, order: 8 },
  { text: "Terima pesanan 24 jam", icon: Clock, bg: "#1F3A36", fg: "#FAF7F0", x: 75, y: 66, r: 0, order: 4 },
  { text: "Langganan mingguan", icon: Repeat, bg: "#4F5BA8", fg: "#FAF7F0", x: 64, y: 14, r: 0, order: 12 },
  { text: "Buka cabang kedua", icon: Store, bg: "#7A9A3A", fg: "#FAF7F0", x: 84, y: 14, r: 0, order: 7 },
  { text: "Antar ke kota sebelah", icon: MapPin, bg: "#D4A338", fg: "#1C1A17", x: 80, y: 150, r: -8, order: 10 },
  { text: "Omzet terus naik", icon: TrendingUp, bg: "#26231F", fg: "#FAF7F0", x: 93, y: 96, r: 32, order: 13 },
];
const BUBBLE_CYCLE = 10; // seconds for one loop: pop in, fall, stack, hold, pop out
const BUBBLE_STAGGER = 0.2; // seconds between each bubble
// Bubbles lower in the pile drop first, so the stack builds from the bottom up.
const DROP_RANK = Object.fromEntries(
  [...BUBBLES].sort((a, b) => a.y - b.y || a.order - b.order).map((bub, i) => [bub.text, i])
);

function FeatureBubbles() {
  const ref = useRef(null);
  const [started, setStarted] = useState(false);

  // Start the animation the first time the section scrolls into view.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStarted(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const T = (y, rot, scale) => `translate(var(--tx), ${y}) rotate(${rot}) scale(${scale})`;
  const fallIn = "cubic-bezier(0.55,0,1,0.45)"; // accelerates like gravity
  const fallOut = "cubic-bezier(0,0.55,0.45,1)"; // slows at the top of the bounce

  return (
    <div ref={ref} className="flex flex-wrap justify-center gap-2 md:relative md:block md:h-[380px]">
      <style>{`
        @keyframes bubble-drop {
          0%   { opacity: 0; transform: ${T("var(--lift)", "0deg", 0.5)}; animation-timing-function: cubic-bezier(0.34,1.56,0.64,1); }
          3%   { opacity: 1; transform: ${T("var(--lift)", "0deg", 1)}; }
          8%   { opacity: 1; transform: ${T("var(--lift)", "0deg", 1)}; animation-timing-function: ${fallIn}; }
          13%  { opacity: 1; transform: ${T("0px", "var(--rot)", 1)}; animation-timing-function: ${fallOut}; }
          15%  { opacity: 1; transform: ${T("var(--bounce)", "var(--rot)", 1)}; animation-timing-function: ${fallIn}; }
          17%  { opacity: 1; transform: ${T("0px", "var(--rot)", 1)}; }
          70%  { opacity: 1; transform: ${T("0px", "var(--rot)", 1)}; }
          72%  { opacity: 1; transform: ${T("0px", "var(--rot)", 1.06)}; }
          76%  { opacity: 0; transform: ${T("0px", "var(--rot)", 0.3)}; }
          100% { opacity: 0; transform: ${T("0px", "var(--rot)", 0.3)}; }
        }
      `}</style>
      {BUBBLES.map(({ text, icon: Icon, bg, fg, x, y, r, order }) => (
        <span
          key={text}
          style={{
            "--x": `${x}%`,
            "--y": `${y}px`,
            "--r": `${r}deg`,
            backgroundColor: bg,
            color: fg,
            transform: "translate(var(--tx), 0px) rotate(var(--rot))",
            animation: `bubble-drop ${BUBBLE_CYCLE}s linear ${DROP_RANK[text] * BUBBLE_STAGGER}s infinite both`,
            animationPlayState: started ? "running" : "paused",
          }}
          className={
            `${order >= 10 ? "hidden md:inline-flex" : "inline-flex"} items-center gap-2 whitespace-nowrap rounded-full py-1.5 pl-1.5 pr-3 text-[13px] font-medium md:gap-2.5 md:py-2.5 md:pl-2.5 md:pr-5 md:text-[17px] ` +
            "shadow-[0_6px_16px_-4px_rgba(28,26,23,0.45)] " +
            // Phones: a short drop, no tilt. Desktop: start upright near the top, fall into the pile, tilt on landing.
            "[--rot:0deg] [--tx:0%] [--lift:-36px] [--bounce:-6px] " +
            "md:absolute md:bottom-[var(--y)] md:left-[var(--x)] md:[--rot:var(--r)] md:[--tx:-50%] md:[--lift:calc(var(--y)-330px)] md:[--bounce:-16px] " +
            "motion-reduce:![animation:none]"
          }
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/15 md:h-7 md:w-7">
            <Icon className="h-3.5 w-3.5 md:h-4 md:w-4" strokeWidth={2.2} />
          </span>
          {text}
        </span>
      ))}
    </div>
  );
}

// Bigger type for the two feature sections in the dark panel (about 1.6x the regular section heading).
const bigHeading = "text-[44px] font-medium leading-[1.02] tracking-[-0.035em] [word-spacing:0.12em] md:text-[64px] lg:text-[80px]";
const bigBody = "text-xl leading-8 md:text-2xl md:leading-9";

// Splits text into words that each grow a little while hovered, then settle back.
// Uses scale (not font size) so the line never reflows or jumps.
// Words listed in `accent` get a slowly flowing gradient fill in warm palette tones.
// Warm-only version (no cream) for headings on the plain page background, readable in light and dark mode.
const ACCENT_GRADIENT_WARM =
  "linear-gradient(90deg, #D4A338 0%, #C85A4B 30%, #B8742E 60%, #D4A338 80%, #C85A4B 100%)";
const ACCENT_GRADIENT =
  "linear-gradient(90deg, #FAF7F0 0%, #DED6C1 18%, #D4A338 38%, #C85A4B 55%, #D4A338 72%, #EBE2CC 88%, #FAF7F0 100%)";

// Words listed in `shine` get a gold base with a bright glint that sweeps across now and then
// (staggered word to word, so the glint travels along the line).
const SHINE_BAND =
  "linear-gradient(110deg, transparent 0%, transparent 36%, rgba(250,247,240,0.6) 44%, #FAF7F0 50%, rgba(250,247,240,0.6) 56%, transparent 64%, transparent 100%)";
const SHINE_BASE = "linear-gradient(90deg, #D4A338 0%, #C98F3A 50%, #D4A338 100%)";

// One word of a HoverWords heading. Accent and shine words animate their gradient (background-position),
// which the browser has to repaint every frame, so the animation is paused while the word is off-screen.
function HoverWord({ word, isAccent, isShine, shineDelay, replayAccent, accentGradient }) {
  const animated = isAccent || isShine;
  const [ref, onScreen] = useOnScreen();
  const playState = onScreen ? "running" : "paused";
  return (
    <span
      ref={animated ? ref : undefined}
      className={
        "inline-block origin-bottom cursor-default transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] " +
        "hover:-translate-y-0.5 hover:scale-[1.1] " +
        "motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:hover:translate-y-0 " +
        (animated ? "bg-clip-text text-transparent pb-[0.14em] -mb-[0.14em] motion-reduce:![animation:none] " : "") +
        // Shine words: hovering fires one quick glint right away; leaving restarts the regular loop
        (isShine ? "hover:![animation:shine-hover_0.7s_ease-out_both]" : "") +
        (isAccent && replayAccent ? "hover:![animation:accent-hover_0.9s_ease-out_both]" : "")
      }
      style={
        isAccent
          ? {
              backgroundImage: accentGradient,
              backgroundSize: "300% 100%",
              animation: "accent-flow 6s ease-in-out infinite alternate",
              animationPlayState: playState,
            }
          : isShine
            ? {
                backgroundImage: `${SHINE_BAND}, ${SHINE_BASE}`,
                backgroundSize: "250% 100%, 100% 100%",
                backgroundRepeat: "no-repeat",
                animation: `shine-sweep 4s ease-in-out ${shineDelay}s infinite`,
                animationPlayState: playState,
              }
            : undefined
      }
    >
      {word}
    </span>
  );
}

// replayAccent: hovering an accent word plays one quick full sweep of its gradient.
function HoverWords({ text, accent = [], shine = [], replayAccent = false, accentGradient = ACCENT_GRADIENT }) {
  let shineIndex = 0;
  return (
    <>
      <style>{`
        @keyframes accent-flow {
          0%   { background-position: 0% 50%; }
          100% { background-position: 100% 50%; }
        }
        @keyframes accent-hover {
          0%   { background-position: 0% 50%; }
          100% { background-position: 100% 50%; }
        }
        @keyframes shine-hover {
          0%   { background-position: 150% 0, 0 0; }
          100% { background-position: -50% 0, 0 0; }
        }
        @keyframes shine-sweep {
          0%   { background-position: 150% 0, 0 0; }
          45%  { background-position: -50% 0, 0 0; }
          100% { background-position: -50% 0, 0 0; }
        }
      `}</style>
      {text.split(" ").map((word, i, arr) => {
        const isAccent = accent.includes(word);
        const isShine = shine.includes(word);
        const shineDelay = isShine ? shineIndex++ * 0.35 : 0;
        return (
          <React.Fragment key={i}>
            <HoverWord
              word={word}
              isAccent={isAccent}
              isShine={isShine}
              shineDelay={shineDelay}
              replayAccent={replayAccent}
              accentGradient={accentGradient}
            />
            {i < arr.length - 1 && " "}
          </React.Fragment>
        );
      })}
    </>
  );
}

// Animated order thread for the assistant card (the seller's view of WhatsApp).
// Plays while the card is in view: an order arrives from the store link with an AI-suggested add-on,
// the seller replies, the buyer thanks them, then the thread clears and loops. Stops and resets out of view.
const CHAT_STEPS = [
  { ms: 700 },  // 0: empty thread
  { ms: 1100 }, // 1: typing
  { ms: 1500 }, // 2: order card
  { ms: 1200 }, // 3: seller reply
  { ms: 900 },  // 4: typing
  { ms: 3400 }, // 5: buyer thanks, hold
  { ms: 500 },  // 6: fade out, then loop
];
const CHAT_ORDER = [
  { qty: 1, name: "Pizza Pepperoni", price: "Rp95.000", img: "/stock/pepperoni.webp" },
  { qty: 2, name: "Es Teh Manis", price: "Rp16.000", img: "/stock/estehmanis.webp", ai: true },
];

function ChatBubble({ show, out = false, className = "", children }) {
  return (
    <div
      className={`flex transition-[transform,opacity] ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${show ? "duration-500" : "duration-150"} ${
        out ? "origin-bottom-right justify-end" : "origin-bottom-left justify-start"
      } ${show ? "translate-y-0 scale-100 opacity-100" : "pointer-events-none translate-y-3 scale-90 opacity-0"} ${
        show ? "" : "absolute inset-x-0 bottom-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}

function AssistantChat({ active }) {
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [step, setStep] = useState(reduce ? 5 : 0);

  useEffect(() => {
    if (reduce) return;
    if (!active) {
      setStep(0);
      return;
    }
    const t = setTimeout(() => setStep((s) => (s + 1) % CHAT_STEPS.length), CHAT_STEPS[step].ms);
    return () => clearTimeout(t);
  }, [active, step, reduce]);

  const fading = step === 6;
  const at = (n) => step >= n && !fading;
  const typing = step === 1 || step === 4;

  return (
    <div className="w-full max-w-[400px] rounded-[28px] border border-[#FAF7F0]/10 bg-[#26231F]/85 p-3 shadow-[0_30px_60px_-24px_rgba(0,0,0,0.7)] backdrop-blur-md">
      {/* Thread header */}
      <div className="flex items-center gap-3 rounded-[20px] bg-[#33302B]/70 px-3 py-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#4E8752] text-[#FAF7F0]">
          <Store className="h-4 w-4" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-tight text-[#FAF7F0]">Pesanan Toko</p>
          <p className="text-xs leading-tight text-[#B7B09E]">via WhatsApp</p>
        </div>
        <span className="flex items-center gap-1.5 text-xs text-[#B7B09E]">
          <span className="h-2 w-2 rounded-full bg-[#4E8752]" />
          aktif
        </span>
      </div>

      {/* Messages, anchored to the bottom like a real chat */}
      <div
        className={`relative flex h-[420px] flex-col justify-end gap-2.5 overflow-hidden px-1 pb-1 pt-4 sm:h-[340px] transition-opacity duration-500 ${
          fading ? "opacity-0" : "opacity-100"
        }`}
        aria-hidden="true"
      >
        {/* 1. Order arrives from the store link */}
        <ChatBubble show={at(2)}>
          <div className="w-[88%] rounded-[22px] rounded-bl-md bg-[#33302B] p-3.5 text-[#FAF7F0]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">Pesanan baru #1042</p>
              <span className="text-[11px] text-[#B7B09E]">10.24</span>
            </div>
            <p className="mt-0.5 text-xs text-[#B7B09E]">Dewi · Antar ke Jl. Kemuning 8</p>
            <ul className="mt-3 space-y-2">
              {CHAT_ORDER.map((item) => (
                <li key={item.name} className="flex items-center gap-2.5">
                  <img src={item.img} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium leading-snug">
                      {item.qty}× {item.name}
                    </p>
                    {item.ai && (
                      <span className="mt-1 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#D4A338]/15 px-2 py-0.5 text-[10px] font-semibold text-[#D4A338]">
                        <Sparkles className="h-3 w-3" strokeWidth={2.2} />
                        Disarankan AI
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-[13px] text-[#DED6C1]">{item.price}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-[#1C1A17]/60 px-3 py-2 text-[13px]">
              <span className="text-[#B7B09E]">Total</span>
              <span className="font-semibold">Rp111.000</span>
            </div>
          </div>
        </ChatBubble>

        {/* 2. Seller confirms */}
        <ChatBubble show={at(3)} out>
          <p className="max-w-[80%] rounded-[22px] rounded-br-md bg-[#4E8752] px-4 py-2.5 text-sm text-[#FAF7F0]">
            Siap kak, pesanan diproses ya!
            <span className="ml-2 inline-flex translate-y-[1px] items-center text-[11px] text-[#FAF7F0]/70">
              10.25 <Check className="ml-0.5 h-3 w-3" /><Check className="-ml-2 h-3 w-3" />
            </span>
          </p>
        </ChatBubble>

        {/* 3. Buyer thanks */}
        <ChatBubble show={at(5)}>
          <p className="max-w-[80%] rounded-[22px] rounded-bl-md bg-[#33302B] px-4 py-2.5 text-sm text-[#FAF7F0]">
            Makasih kak, ditunggu!
            <span className="ml-2 text-[11px] text-[#B7B09E]">10.25</span>
          </p>
        </ChatBubble>

        {/* Typing indicator, always last in the thread */}
        <ChatBubble show={typing}>
          <span className="inline-flex items-center gap-1 rounded-[22px] rounded-bl-md bg-[#33302B] px-4 py-3.5">
            {[0, 1, 2].map((d) => (
              <span
                key={d}
                className="h-2 w-2 animate-bounce rounded-full bg-[#B7B09E]"
                style={{ animationDelay: `${d * 120}ms` }}
              />
            ))}
          </span>
        </ChatBubble>
      </div>
    </div>
  );
}

// Assistant card video: put your file in frontend/public/ and set the path, e.g. "/assistant.webm".
// While null, the animated order thread (AssistantChat) fills the right side instead.
const ASSISTANT_VIDEO = null;

function AssistantCard() {
  const [videoOk, setVideoOk] = useState(Boolean(ASSISTANT_VIDEO));
  const icons = [MessageCircle, Sparkles, Store];
  const ref = useRef(null);
  const [shown, setShown] = useState(false);

  // Pops out whenever the card scrolls into view, and pops back down when it leaves
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setShown(entry.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Shared entrance styling: hidden and shifted until `shown`, then eased in after `delay` ms
  const enter = (delay, hidden = "translate-y-6 opacity-0") =>
    `transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${
      shown ? "translate-y-0 scale-100 opacity-100" : hidden
    }`;

  return (
    <div
      ref={ref}
      className={`relative isolate overflow-hidden rounded-[32px] bg-[#1C1A17] text-[#FAF7F0] shadow-[0_30px_60px_-20px_rgba(28,26,23,0.6)] ${enter(
        0,
        "translate-y-16 scale-[0.88] opacity-0"
      )} motion-reduce:translate-y-0 motion-reduce:scale-100 motion-reduce:opacity-100`}
    >
      {/* Warm light from the top-left corner, like the reference's green glow */}
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(90%_120%_at_0%_0%,rgba(110,104,95,0.55)_0%,rgba(51,48,43,0.6)_35%,transparent_70%)]" />

      {/* Right side: video (or placeholder light), faded into the card with no visible edge */}
      <div className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-full md:w-[62%] [mask-image:linear-gradient(to_right,transparent_0%,black_35%,black_80%,transparent_100%),linear-gradient(to_bottom,transparent_0%,black_20%,black_80%,transparent_100%)] [mask-composite:intersect] [-webkit-mask-composite:source-in]">
        {videoOk ? (
          <video
            className="h-full w-full object-cover opacity-60 md:opacity-100 motion-reduce:hidden"
            src={ASSISTANT_VIDEO}
            autoPlay
            muted
            loop
            playsInline
            aria-hidden="true"
            onError={() => setVideoOk(false)}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <div
              className="h-[340px] w-[340px] rounded-full blur-3xl motion-reduce:![animation:none]"
              style={{
                background:
                  "radial-gradient(closest-side, rgba(212,163,56,0.45) 0%, rgba(200,90,75,0.2) 45%, transparent 100%)",
                animation: "warm-breathe 5s ease-in-out infinite alternate",
                animationPlayState: shown ? "running" : "paused",
              }}
            />
          </div>
        )}
      </div>

      <div className="grid gap-10 p-8 sm:p-10 lg:min-h-[600px] lg:grid-cols-[minmax(0,1fr)_400px] lg:items-center lg:gap-12 lg:p-12">
      <div className="flex min-h-[380px] flex-col justify-between lg:h-full lg:min-h-0">
        {/* Overlapping icon badges, top-left */}
        <div className="flex">
          {icons.map((Icon, i) => (
            <span
              key={i}
              style={{ transitionDelay: shown ? `${350 + i * 110}ms` : "0ms" }}
              className={`-ml-3 flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#1C1A17] bg-[#FAF7F0] text-[#4A443B] first:ml-0 ${enter(
                0,
                "scale-0 opacity-0"
              )} motion-reduce:scale-100 motion-reduce:opacity-100`}
            >
              <Icon className="h-6 w-6" strokeWidth={1.8} />
            </span>
          ))}
        </div>

        <div
          className={`mt-24 max-w-xl ${enter(0)} motion-reduce:translate-y-0 motion-reduce:opacity-100`}
          style={{ transitionDelay: shown ? "500ms" : "0ms" }}
        >
          <h2 className="text-[40px] font-medium leading-[1.05] tracking-[-0.035em] md:text-[56px]" style={display}>
            Tokomu kini hadir di obrolan.
          </h2>
          <p className="mt-5 max-w-md text-lg leading-7 text-[#CFC6B1]">
            Pembeli memesan dari tautan tokomu, AI menyarankan menu pendamping, lalu pesanannya langsung masuk ke{" "}
            <span className="whitespace-nowrap">WhatsApp-mu.</span> Kamu tinggal proses. Semua didukung oleh{" "}
            <a
              href="#features"
              onClick={(e) => scrollToSection(e, "#features")}
              className="text-[#FAF7F0] underline decoration-[#CFC6B1]/60 underline-offset-4 transition hover:decoration-[#FAF7F0]"
            >
              asisten pintar kami
            </a>
            .
          </p>
        </div>
      </div>

        {/* Right column: animated order thread until a video is set */}
        {!videoOk && (
          <div
            className={`flex justify-center lg:justify-end ${enter(0)} motion-reduce:translate-y-0 motion-reduce:opacity-100`}
            style={{ transitionDelay: shown ? "650ms" : "0ms" }}
          >
            <AssistantChat active={shown} />
          </div>
        )}
      </div>
    </div>
  );
}

// Integration chips for the marquee. Generic capabilities only (no third-party brand names or logos).
// Only features that work in the app today. Add new chips here as features ship.
const INTEGRATIONS_TOP = [
  { label: "Kurir instan", icon: Bike },
  { label: "Notifikasi WhatsApp", icon: MessageCircle },
  { label: "Peta lokasi toko", icon: Map },
  { label: "Rekomendasi menu", icon: Sparkles },
];
const INTEGRATIONS_BOTTOM = [
  { label: "Ulasan pembeli", icon: Star },
  { label: "Email pelanggan", icon: Mail },
  { label: "Pengingat pesanan", icon: Bell },
  { label: "Jadwal pre-order", icon: CalendarDays },
];

function MarqueeRow({ items, reverse = false, duration = 40 }) {
  const [ref, onScreen] = useOnScreen();
  return (
    <div ref={ref} className="flex overflow-hidden">
      {/* Items are listed twice so sliding by half loops seamlessly */}
      <div
        className="flex shrink-0 gap-3 pr-3 group-hover:![animation-play-state:paused] motion-reduce:![animation:none]"
        style={{
          animation: `marquee-slide ${duration}s linear infinite ${reverse ? "reverse" : ""}`,
          animationPlayState: onScreen ? "running" : "paused",
        }}
      >
        {[...items, ...items, ...items, ...items].map(({ label, icon: Icon }, i) => (
          <span
            key={i}
            className="inline-flex shrink-0 items-center gap-3 rounded-full border border-[#FAF7F0]/15 bg-[#FAF7F0]/[0.06] py-2.5 pl-2.5 pr-5 text-base font-medium text-[#FAF7F0] backdrop-blur transition hover:border-[#FAF7F0]/40 hover:bg-[#FAF7F0]/[0.12]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FAF7F0] text-[#4A443B]">
              <Icon className="h-4 w-4" strokeWidth={2} />
            </span>
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

function IntegrationMarquee() {
  return (
    <div className="group space-y-3 [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
      <style>{`@keyframes marquee-slide { from { transform: translateX(0); } to { transform: translateX(-50%); } }`}</style>
      <MarqueeRow items={INTEGRATIONS_TOP} duration={45} />
      <MarqueeRow items={INTEGRATIONS_BOTTOM} duration={50} reverse />
    </div>
  );
}

// Three features the product already has (AI recommendations, WhatsApp promos, sales analytics).
const FUTURE_FEATURES = [
  {
    icon: Sparkles,
    title: "Rekomendasi AI",
    text: "Menu yang tepat untuk pelanggan yang tepat, disarankan otomatis.",
  },
  {
    icon: MessageCircle,
    title: "Promosi WhatsApp",
    text: "Materi promosi siap kirim, ditulis untukmu dalam hitungan detik.",
  },
  {
    icon: BarChart3,
    title: "Analisis Penjualan",
    text: "Jam ramai, menu terlaris, dan tren omzet, selalu terpantau.",
  },
];

function FutureCard() {
  return (
    <div className="relative overflow-hidden rounded-[32px] bg-[#1C1A17] p-8 text-[#FAF7F0] sm:p-10 lg:p-14">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_90%_at_100%_100%,rgba(110,104,95,0.45)_0%,transparent_65%)]" />
      <div className="relative">
        <h2 className="max-w-3xl text-[40px] font-medium leading-[1.05] tracking-[-0.035em] md:text-[56px]" style={display}>
          <HoverWords text="Dibangun untuk langkah berikutnya." accent={["berikutnya."]} replayAccent />
        </h2>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-[#CFC6B1] md:text-xl">
          Teknologi yang tumbuh bersama usahamu, dari pesanan pertama hingga cabang barumu.
        </p>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {FUTURE_FEATURES.map(({ icon: Icon, title, text }) => (
            <div
              key={title}
              className="rounded-3xl border border-[#FAF7F0]/10 bg-[#FAF7F0]/[0.04] p-6 transition duration-300 hover:-translate-y-1 hover:border-[#FAF7F0]/25 hover:bg-[#FAF7F0]/[0.08] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <span className="mb-5 flex h-11 w-11 items-center justify-center rounded-full bg-[#FAF7F0] text-[#4A443B]">
                <Icon className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <h3 className="text-xl font-medium tracking-[-0.01em]" style={display}>{title}</h3>
              <p className="mt-2 text-[15px] leading-6 text-[#CFC6B1]">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Domain shown in the store link demo. Set this to By's real domain once it is registered.
const STORE_DOMAIN = "by.id";

// Example stores for the link demo: the slug that gets typed, then the menu that appears when the link "opens".
const DEMO_STORES = [
  {
    slug: "pizza-gaza",
    name: "Pizza Gaza",
    items: [
      { n: "Pizza Margherita", p: "Rp85.000", img: "/stock/pizza.jpg" },
      { n: "Pizza Pepperoni", p: "Rp95.000", img: "/stock/pepperoni.webp" },
      { n: "Es Teh Manis", p: "Rp8.000", img: "/stock/estehmanis.webp" },
    ],
  },
  {
    slug: "warung-bu-sri",
    name: "Warung Bu Sri",
    items: [
      { n: "Nasi Goreng Kampung", p: "Rp25.000", img: "/stock/nasgorkampung.jpeg" },
      { n: "Es Teh Manis", p: "Rp8.000", img: "/stock/estehmanis.webp" },
      { n: "Kopi Susu", p: "Rp18.000", img: "/stock/kopisusu.jpg" },
    ],
  },
  {
    slug: "kopi-senja",
    name: "Kopi Senja",
    items: [
      { n: "Kopi Susu Gula Aren", p: "Rp28.000", img: "/stock/kopisusu.jpg" },
      { n: "Croissant Mentega", p: "Rp32.000", img: "/stock/croissant.jpg" },
      { n: "Es Teh Manis", p: "Rp8.000", img: "/stock/estehmanis.webp" },
    ],
  },
];

// Browser-style store link demo, played like a camera move:
// the card pops out on scroll, zooms in on the address bar while a store link types out,
// zooms back out as that store's menu fills the page, then zooms in again for the next store.
// While zoomed, the camera follows the typing cursor and trails slightly behind it, so the
// shot pans along the name as it is written (and back along it as it is deleted).
// Out of view it pops back down and restarts from the first store next time.
//   idle -> zoomin -> typing -> open -> close -> deleting -> typing (next store) ...
const ZOOMED_PHASES = ["zoomin", "typing", "close", "deleting"];

function StoreLinkDemo() {
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState(reduce ? DEMO_STORES[0].slug : "");
  const [phase, setPhase] = useState("idle");
  const [copied, setCopied] = useState(false);

  // Pop out when scrolled into view, pop back down when it leaves
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setShown(entry.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The sequence. Each phase waits, then moves to the next.
  useEffect(() => {
    if (reduce) return;
    if (!shown) {
      setPhase("idle");
      setTyped("");
      setIdx(0);
      return;
    }
    const full = DEMO_STORES[idx].slug;
    let t;
    if (phase === "idle") t = setTimeout(() => setPhase("zoomin"), 900); // let the pop-out land first
    else if (phase === "zoomin") t = setTimeout(() => setPhase("typing"), 750); // camera push-in
    else if (phase === "typing") {
      if (typed.length < full.length) t = setTimeout(() => setTyped(full.slice(0, typed.length + 1)), 110);
      else t = setTimeout(() => setPhase("open"), 800); // hold on the finished name
    } else if (phase === "open") t = setTimeout(() => setPhase("close"), 3400); // zoomed out, store visible
    else if (phase === "close") t = setTimeout(() => setPhase("deleting"), 850); // menu clears, camera pushes in
    else if (phase === "deleting") {
      if (typed.length > 0) t = setTimeout(() => setTyped(full.slice(0, typed.length - 1)), 30);
      else {
        setIdx((i) => (i + 1) % DEMO_STORES.length);
        setPhase("typing");
      }
    }
    return () => clearTimeout(t);
  }, [shown, phase, typed, idx, reduce]);

  // The copy button flashes "Tersalin" once the camera has pulled back
  useEffect(() => {
    if (phase !== "open") return;
    const t = setTimeout(() => setCopied(true), 1000);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1400);
    return () => clearTimeout(t);
  }, [copied]);

  const zoomed = !reduce && ZOOMED_PHASES.includes(phase);

  // Camera tracking. Positions come from layout (offsetLeft/offsetTop), so transforms don't skew them.
  const cameraRef = useRef(null);
  const caretRef = useRef(null);
  const [cam, setCam] = useState("translate(0px, 0px) scale(1)");
  useLayoutEffect(() => {
    if (!zoomed) {
      setCam("translate(0px, 0px) scale(1)");
      return;
    }
    const camera = cameraRef.current;
    const caret = caretRef.current;
    if (!camera || !caret) return;
    const w = camera.offsetWidth;
    const h = camera.offsetHeight;
    const z = w < 480 ? 1.8 : 2.2; // a little less zoom on phones
    const cx = caret.offsetLeft; // relative to the window, which sits at the camera's top-left
    const cy = caret.offsetTop + caret.offsetHeight / 2;
    // Keep the cursor about 60% across and 45% down the shot; never drift far past the window's left edge
    const tx = Math.min(w * 0.6 - z * cx, 24);
    const ty = h * 0.45 - z * cy;
    setCam(`translate(${tx}px, ${ty}px) scale(${z})`);
  }, [zoomed, typed, phase, idx]);

  // Big moves (push in, pull back) ease in and out; following the cursor eases out so it trails behind
  const bigMove = phase === "zoomin" || phase === "open" || phase === "close" || phase === "idle";
  const filled = reduce || phase === "open";
  const store = DEMO_STORES[idx];

  return (
    <div ref={ref} className="relative">
      <div className="pointer-events-none absolute -inset-8 rounded-full bg-[radial-gradient(closest-side,rgb(var(--card))_0%,transparent_100%)]" />

      {/* Stage: an invisible, fixed area a bit larger than the window. When the camera zooms,
          the window grows past it and dissolves into the page through feathered edges, no box. */}
      <div
        className="pointer-events-none relative -m-6 p-6 [--fade:20px] sm:-m-16 sm:p-16 sm:[--fade:52px]"
        style={{
          WebkitMaskImage:
            "linear-gradient(to right, transparent 0, black var(--fade), black calc(100% - var(--fade)), transparent 100%), linear-gradient(to bottom, transparent 0, black var(--fade), black calc(100% - var(--fade)), transparent 100%)",
          WebkitMaskComposite: "source-in",
          maskImage:
            "linear-gradient(to right, transparent 0, black var(--fade), black calc(100% - var(--fade)), transparent 100%), linear-gradient(to bottom, transparent 0, black var(--fade), black calc(100% - var(--fade)), transparent 100%)",
          maskComposite: "intersect",
        }}
      >
        {/* Camera: scales and pans the whole window to follow the cursor */}
        <div
          ref={cameraRef}
          className={`transition-transform motion-reduce:transition-none ${
            bigMove ? "duration-[1000ms] ease-[cubic-bezier(0.65,0,0.35,1)]" : "duration-[700ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          }`}
          style={{ transform: cam, transformOrigin: "0 0" }}
        >
        {/* Window: pops out on scroll */}
        <div
          className={`pointer-events-auto relative rounded-[32px] border border-line bg-card p-5 shadow-[0_30px_60px_-30px_rgba(28,26,23,0.45)] transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none sm:p-7 ${
            shown || reduce ? "translate-y-0 scale-100 opacity-100" : "translate-y-12 scale-[0.9] opacity-0"
          }`}
        >
          {/* Window dots */}
          <div className="mb-5 flex gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#C85A4B]/70" />
            <span className="h-3 w-3 rounded-full bg-[#D4A338]/70" />
            <span className="h-3 w-3 rounded-full bg-[#4E8752]/70" />
          </div>

          {/* Address bar */}
          <div className="flex items-center gap-3 rounded-full border border-line bg-page py-2 pl-4 pr-2">
            <Link2 className="h-5 w-5 shrink-0 text-muted" />
            <p
              className="min-w-0 flex-1 truncate text-lg sm:text-2xl"
              style={display}
              aria-label={`${STORE_DOMAIN}/${store.slug}`}
            >
              <span className="text-muted">{STORE_DOMAIN}/</span>
              <span className="font-medium text-ink">{typed}</span>
              <span ref={caretRef} className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[3px] animate-pulse bg-ink motion-reduce:hidden" />
            </p>
            <button
              type="button"
              onClick={() => setCopied(true)}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition ${
                copied ? "bg-[#4E8752] text-[#FAF7F0]" : "bg-ink text-page hover:opacity-90"
              }`}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Tersalin" : "Salin"}
            </button>
          </div>

          {/* The store page behind the link: skeleton while typing, the real menu once it "opens" */}
          <div aria-hidden="true">
            <div className="relative mt-5 flex h-6 items-center gap-2">
              <span
                className={`h-2.5 w-28 rounded-full bg-line transition-opacity duration-300 ${filled ? "opacity-0" : "opacity-100"}`}
              />
              <span
                className={`absolute flex items-center gap-2 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                  filled ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
                }`}
              >
                <span className="text-sm font-semibold text-ink" style={display}>
                  {store.name}
                </span>
                <span className="rounded-full bg-[#4E8752]/15 px-2 py-0.5 text-[10px] font-semibold text-[#4E8752]">Buka</span>
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-3">
              {store.items.map((item, i) => (
                <div key={i} className="relative rounded-2xl border border-line bg-page p-2.5">
                  {/* Skeleton */}
                  <div className={`transition-opacity duration-300 ${filled ? "opacity-0" : "opacity-100"}`}>
                    <div className="mb-2 aspect-[4/3] rounded-xl bg-card" />
                    <div className="mb-1.5 h-2 w-3/4 rounded-full bg-line" />
                    <div className="h-2 w-1/2 rounded-full bg-line" />
                  </div>
                  {/* Real item, popping in one after another */}
                  <div
                    className={`absolute inset-2.5 transition-[transform,opacity] ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${
                      filled ? "scale-100 opacity-100 duration-500" : "scale-90 opacity-0 duration-200"
                    }`}
                    style={{ transitionDelay: filled && !reduce ? `${450 + i * 120}ms` : "0ms" }}
                  >
                    <img src={item.img} alt="" loading="lazy" className="mb-2 aspect-[4/3] w-full rounded-xl object-cover" />
                    <p className="truncate text-[11px] font-semibold leading-tight text-ink sm:text-xs">{item.n}</p>
                    <p className="mt-0.5 text-[11px] text-muted sm:text-xs">{item.p}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}

// The three real steps, each with a tiny preview of that step.
const STEP_ITEMS = [
  {
    icon: UserPlus,
    title: "Daftarkan tokomu",
    text: "Isi nama usaha dan nomor WhatsApp. Etalase langsung jadi.",
    preview: (
      <div className="space-y-2">
        <div className="h-8 rounded-xl border border-line bg-page px-3 text-xs leading-8 text-muted">Warung Bu Sri</div>
        <div className="h-8 rounded-xl border border-line bg-page px-3 text-xs leading-8 text-muted">0812 3456 7890</div>
        <div className="h-8 rounded-full bg-ink text-center text-xs font-semibold leading-8 text-page">Daftar Toko</div>
      </div>
    ),
  },
  {
    icon: Store,
    title: "Tambah menumu",
    text: "Unggah foto, harga, dan stok. Bisa diubah kapan saja.",
    preview: (
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-page p-2.5">
        <div className="h-12 w-12 shrink-0 rounded-xl bg-[#D4A338]/40" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-ink">Nasi Goreng Kampung</p>
          <p className="text-[11px] text-muted">Rp45.000 · 12 porsi</p>
        </div>
        <span className="rounded-full bg-[#4E8752]/15 px-2 py-0.5 text-[10px] font-semibold text-[#4E8752]">Tampil</span>
      </div>
    ),
  },
  {
    icon: Send,
    title: "Bagikan & terima pesanan",
    text: "Kirim tautan tokomu. Pesanan masuk langsung ke WhatsApp.",
    preview: (
      <div className="space-y-2">
        <div className="ml-auto w-4/5 rounded-2xl rounded-br-md bg-[#4E8752] px-3 py-2 text-[11px] text-[#FAF7F0]">
          Halo kak, saya pesan 2 Nasi Goreng Kampung ya
        </div>
        <div className="w-3/5 rounded-2xl rounded-bl-md border border-line bg-page px-3 py-2 text-[11px] text-ink">Siap, segera diproses!</div>
      </div>
    ),
  },
];

function StepsTimeline() {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className="relative">
      {/* Connecting line that draws across on desktop */}
      <div className="absolute left-[16.66%] right-[16.66%] top-6 hidden h-[2px] bg-line md:block" aria-hidden="true">
        <div
          className={`h-full origin-left bg-ink transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            shown ? "scale-x-100" : "scale-x-0"
          }`}
        />
      </div>

      <ol className="grid gap-6 md:grid-cols-3">
        {STEP_ITEMS.map(({ icon: Icon, title, text, preview }, i) => (
          <li
            key={title}
            style={{ transitionDelay: shown ? `${200 + i * 350}ms` : "0ms" }}
            className={`flex flex-col items-center text-center transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${
              shown ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
            } motion-reduce:translate-y-0 motion-reduce:opacity-100`}
          >
            {/* Number badge sits on the line */}
            <span className="relative z-10 mb-6 flex h-12 w-12 items-center justify-center rounded-full border-4 border-page bg-ink text-sm font-bold text-page">
              {i + 1}
            </span>
            <div className="w-full flex-1 rounded-[28px] border border-line bg-card p-6 text-left transition duration-300 hover:-translate-y-1 hover:shadow-[0_20px_40px_-20px_rgba(28,26,23,0.45)] motion-reduce:hover:translate-y-0">
              <div className="mb-5">{preview}</div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-page text-ink">
                  <Icon className="h-4 w-4" />
                </span>
                <h3 className="text-xl font-medium tracking-[-0.02em]" style={display}>
                  {title}
                </h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

// FAQ answers describe features the app has today. Add pricing here once it is decided.
const FAQS = [
  {
    q: "Bagaimana pembeli memesan dari tokoku?",
    a: "Pembeli membuka tautan tokomu, memilih menu, lalu mengisi nama dan alamat. Pesanan langsung terkirim ke WhatsApp-mu lengkap dengan rinciannya.",
  },
  {
    q: "Apakah pembeli harus membuat akun?",
    a: "Tidak perlu. Pembeli cukup mengisi nama, nomor WhatsApp, dan alamat pengantaran saat memesan.",
  },
  {
    q: "Bagaimana cara menambah atau mengubah menu?",
    a: "Buka Daftar Menu di dashboard, lalu klik Tambah Menu. Unggah foto, isi harga dan stok. Menu juga bisa disembunyikan sementara kalau sedang habis.",
  },
  {
    q: "Apa itu rekomendasi menu AI?",
    a: "Etalasemu otomatis menyarankan menu pendamping, misalnya minuman untuk pembeli pizza, berdasarkan kebiasaan pembeli dan menu terlaris.",
  },
  {
    q: "Bisa bantu buat promosi?",
    a: "Bisa. Fitur Tulis Promosi menyusun teks untuk status WhatsApp atau caption Instagram, tinggal salin dan bagikan.",
  },
  {
    q: "Apakah bisa dikelola dari HP?",
    a: "Bisa. Dashboard dan etalase dirancang untuk layar HP, jadi kamu bisa cek pesanan dan ubah menu dari mana saja.",
  },
];

// Each question opens into a short chat: your question on the right, then a typing indicator, then the answer.
function FaqChat() {
  const [open, setOpen] = useState(null);
  const [typing, setTyping] = useState(false);
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const toggle = (i) => {
    if (open === i) {
      setOpen(null);
      return;
    }
    setOpen(i);
    if (!reduce) setTyping(true);
  };

  useEffect(() => {
    if (!typing) return;
    const t = setTimeout(() => setTyping(false), 750);
    return () => clearTimeout(t);
  }, [typing, open]);

  return (
    <ol className="space-y-3">
      {FAQS.map(({ q, a }, i) => {
        const isOpen = open === i;
        const panelId = `faq-panel-${i}`;
        return (
          <li
            key={q}
            className={`overflow-hidden rounded-[28px] border transition-colors duration-300 ${
              isOpen ? "border-ink/25 bg-card shadow-[0_20px_40px_-24px_rgba(28,26,23,0.5)]" : "border-line bg-card/60 hover:bg-card"
            }`}
          >
            <button
              type="button"
              onClick={() => toggle(i)}
              aria-expanded={isOpen}
              aria-controls={panelId}
              className="flex w-full items-center gap-4 px-5 py-4 text-left sm:px-6"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-xs font-semibold text-muted">
                {i + 1}
              </span>
              <span className="flex-1 text-base font-medium tracking-[-0.01em] sm:text-lg" style={display}>
                {q}
              </span>
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all duration-300 ${
                  isOpen ? "rotate-45 border border-line bg-page text-ink" : "bg-ink text-page"
                }`}
              >
                <Plus className="h-4 w-4" />
              </span>
            </button>

            {/* Answer area: animates its height open and closed */}
            <div
              id={panelId}
              role="region"
              className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
              }`}
            >
              <div className="overflow-hidden">
                <div className="space-y-3 px-5 pb-5 sm:px-6">
                  {/* Your question */}
                  <div className="flex justify-end">
                    <p className="max-w-[80%] rounded-3xl rounded-br-md bg-ink px-4 py-2.5 text-sm text-page">{q}</p>
                  </div>
                  {/* Answer from the store team */}
                  <div className="flex items-end gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D4A338] text-xs font-bold text-[#1C1A17]">
                      B
                    </span>
                    {isOpen && typing ? (
                      <span className="inline-flex items-center gap-1 rounded-3xl rounded-bl-md border border-line bg-page px-4 py-3.5" aria-label="Sedang mengetik">
                        {[0, 1, 2].map((d) => (
                          <span
                            key={d}
                            className="h-2 w-2 animate-bounce rounded-full bg-muted"
                            style={{ animationDelay: `${d * 120}ms` }}
                          />
                        ))}
                      </span>
                    ) : (
                      <p className="animate-modal-in max-w-[85%] rounded-3xl rounded-bl-md border border-line bg-page px-4 py-2.5 text-sm leading-relaxed text-ink">
                        {a}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// One big sentence that "reads itself": words start faint and light up in order as the section scrolls by.
// Accent words get the warm gradient and an underline that draws once the sentence is fully lit.
function ScrollRevealLine({ text, accent = [] }) {
  const ref = useRef(null);
  const [progress, setProgress] = useState(0);
  const words = text.split(" ");

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setProgress(1);
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when the line enters the lower part of the screen, 1 when it reaches the upper-middle
      const p = (vh * 0.85 - rect.top) / (vh * 0.55);
      setProgress(Math.max(0, Math.min(1, p)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const lit = progress * words.length; // how many words are lit, fractional
  const done = progress >= 0.999;

  return (
    <section className="relative overflow-hidden py-32 lg:py-44">
      {/* Faint warm light that fills in with the sentence */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[900px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-opacity duration-300"
        style={{
          opacity: progress * 0.9,
          background: "radial-gradient(closest-side, rgba(212,163,56,0.18), rgba(200,90,75,0.08) 55%, transparent)",
        }}
      />
      <div className={container}>
        <p
          ref={ref}
          aria-label={text}
          className="relative mx-auto max-w-5xl text-center text-[36px] font-medium leading-[1.12] tracking-[-0.035em] [word-spacing:0.08em] md:text-[60px] lg:text-[72px]"
          style={display}
        >
          {words.map((word, i) => {
            const t = Math.max(0, Math.min(1, lit - i)); // 0 = faint, 1 = fully lit
            const isAccent = accent.includes(word);
            return (
              <React.Fragment key={i}>
                <span
                  aria-hidden="true"
                  className="relative inline-block"
                  style={{
                    opacity: 0.14 + t * 0.86,
                    transform: `translateY(${(1 - t) * 0.12}em)`,
                    filter: `blur(${(1 - t) * 3}px)`,
                  }}
                >
                  <span
                    className={isAccent ? "bg-clip-text pb-[0.14em] text-transparent" : "text-ink"}
                    style={isAccent ? { backgroundImage: ACCENT_GRADIENT_WARM } : undefined}
                  >
                    {word}
                  </span>
                  {isAccent && (
                    <span
                      className="absolute bottom-[0.02em] left-0 h-[0.06em] w-full origin-left rounded-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{ backgroundImage: ACCENT_GRADIENT_WARM, transform: `scaleX(${done ? 1 : 0})` }}
                    />
                  )}
                </span>
                {i < words.length - 1 && " "}
              </React.Fragment>
            );
          })}
        </p>
      </div>
    </section>
  );
}

// Phrases for the second headline line.
const ROTATING = ["Pegang kendali.", "Atur Pertumbuhan.", "Maksimalkan Potensi."];
const ROTATE_MS = 3200; 

function RotatingText({ items = ROTATING, interval = ROTATE_MS }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setIndex((i) => (i + 1) % items.length), interval);
    return () => clearInterval(id);
  }, [items.length, interval]);

  const leaving = (index - 1 + items.length) % items.length;

  return (
    <span className="grid overflow-hidden pb-[0.15em] -mb-[0.15em]" aria-live="off">
      {items.map((text, i) => {
        const pos =
          i === index
            ? "translate-y-0 opacity-100"
            : i === leaving
              ? "-translate-y-full opacity-0"
              : "translate-y-full opacity-0";
        return (
          <span
            key={text}
            aria-hidden={i !== index}
            className={`[grid-area:1/1] transition-all duration-500 ease-in-out motion-reduce:transition-none motion-reduce:translate-y-0 ${pos}`}
          >
            {text}
          </span>
        );
      })}
    </span>
  );
}

export default function FullLanding() {
  const { isAuthenticated, seller } = useAuth();
  const sellerTo = isAuthenticated ? "/seller/dashboard" : "/seller/login";
  const sellerCtaTo = isAuthenticated ? "/seller/dashboard" : "/seller/register"; // "Baru Mau Mulai Jualan?" buttons
  const [videoOk, setVideoOk] = useState(Boolean(HERO_VIDEO));
  const lightText = videoOk && VIDEO_IS_DARK;
  // Nav is transparent at the very top and turns solid once the page scrolls.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const overHero = !scrolled && lightText; // transparent nav over dark footage: switch nav to cream
  const sellerLabel = isAuthenticated ? `Kelola ${seller?.store?.name || "Toko"}` : "Baru Mau Mulai Jualan?";

  return (
    <div className="bg-page text-ink antialiased" style={body}>
      {/* Sticky nav (96px) */}
      <header
        className={`sticky top-0 z-30 border-b transition-[background-color,border-color,color,backdrop-filter] duration-300 ${
          scrolled ? "border-line bg-page/85 backdrop-blur" : "border-transparent bg-transparent"
        } ${overHero ? "text-[#FAF7F0]" : ""}`}
      >
        <nav className={`${container} flex h-[96px] items-center gap-3 sm:gap-8`} aria-label="Main">
          <Link to="/" aria-label="By home" className="mr-2 flex shrink-0 items-center sm:mr-8 lg:mr-12">
            <Logo className="h-14 w-auto" white={overHero} />
          </Link>
          <ul className="hidden items-center gap-8 lg:flex">
            {NAV.map(({ label, href, menu }) => (
  <li key={label}>
    <a
      href={href}
      onClick={(e) => scrollToSection(e, href)}
      className="inline-flex items-center gap-1.5 font-semibold hover:text-muted"
    >
      {label}
      {menu && (
        <svg className="h-3 w-3" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" />
        </svg>
      )}
    </a>
  </li>
))}
          </ul>
          <Link
  to={sellerTo}
  className="ml-auto inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full bg-[#CFC6B1] px-4 text-sm font-semibold sm:px-6 sm:text-base text-[#1C1A17] shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_4px_0_#B7B09E,0_8px_14px_rgba(110,104,95,0.30)] transition duration-150 hover:-translate-y-0.5 hover:bg-[#DED6C1] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_6px_0_#B7B09E,0_12px_18px_rgba(110,104,95,0.34)] active:translate-y-1 active:shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_0_0_#B7B09E,0_2px_4px_rgba(110,104,95,0.25)] motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4A7C9B]"
>
  {isAuthenticated ? (
  "Dashboard Toko"
) : (
  <>
    <span className="sm:hidden">Seller Login</span>
    <span className="hidden sm:inline">Login sebagai Seller</span>
  </>
)}
</Link>
          <ThemeToggle className={overHero ? "!border-[#FAF7F0]/40 !text-[#FAF7F0] hover:!bg-[#FAF7F0]/10" : ""} />
        </nav>
      </header>

      {/* 1. Hero */}
      <div className="relative isolate -mt-[96px] overflow-hidden">
        {/* Fallback gradient, visible if the video is missing or still loading */}
        <div className="absolute inset-0 -z-30 bg-page bg-[radial-gradient(60%_70%_at_70%_45%,rgb(var(--card))_0%,transparent_60%)]" />
        {videoOk && (
          <>
            <video
              className="absolute inset-0 -z-20 h-full w-full object-cover motion-reduce:hidden"
              src={HERO_VIDEO}
              poster={HERO_POSTER || undefined}
              autoPlay
              muted
              loop
              playsInline
              aria-hidden="true"
              onError={() => setVideoOk(false)}
            />
            {/* Overlay keeps the text readable over the footage */}
            <div
              className={`absolute inset-0 -z-10 ${
                VIDEO_IS_DARK
                  ? "bg-[linear-gradient(90deg,rgba(28,26,23,.7)_0%,rgba(28,26,23,.2)_55%,rgba(28,26,23,.4)_100%)]"
                  : "bg-[linear-gradient(90deg,rgba(250,247,240,.65)_0%,rgba(250,247,240,.15)_55%,rgba(250,247,240,.35)_100%)]"
              }`}
            />
          </>
        )}
        <div className={`${lightText ? "text-[#FAF7F0]" : "text-ink"} ${container} flex min-h-screen flex-col items-start justify-end gap-8 pb-20 lg:flex-row lg:items-end lg:justify-between`}>
          <div>
            <h1 className="mb-8 text-[clamp(44px,7vw,100px)] font-medium leading-[1.05] tracking-[-0.035em]" style={display}>
  Bangun bisnismu.
  <RotatingText />
</h1>
            <p className="mb-10 max-w-xl text-xl leading-7">
              Mulai Usahamu. Tentukan Jalanmu.
            </p>
            <Pill variant={lightText ? "videoSolid" : "solid"} size="lg" to="/reseller-contoh">Buka Toko Contoh</Pill>
          </div>
          <Pill variant={lightText ? "videoOutline" : "outline"} size="lg" to={sellerCtaTo}>{sellerLabel}</Pill>
        </div>
      </div>

            {/* 2. Dark beige panel tucked over the hero */}
      <div className="relative z-10 -mt-12 rounded-[48px] bg-[#4A443B] text-[#FAF7F0] dark:bg-[#38332C]">
        <PanelGlows />
        <Section>
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <h2 className={`mb-8 ${bigHeading}`} style={display}>
                <HoverWords text="Jangkau Audiens dengan Caramu." accent={["Caramu."]} />
              </h2>
              <p className={`max-w-xl ${bigBody} text-[#CFC6B1]`}>
                Temukan cara terbaik untuk menjangkau audiens yang tepat dan mengembangkan bisnismu. Bangun koneksi, perluas jangkauan, dan ciptakan peluang baru dengan caramu sendiri.
              </p>
            </div>
            <div className="relative">
              <WarmGlow />
              <StorePreview className="relative h-[460px] w-full lg:h-[600px]" />
            </div>
          </div>
        </Section>
  
      {/* 3. Everywhere: popping feature bubbles */}
      <Section id="features">
        <h2 className={`mb-6 ${bigHeading}`} style={display}>
          <HoverWords text="Jual produkmu. Dapati peluang baru." shine={["produkmu.", "baru."]} />
        </h2>
        <p className={`mb-12 max-w-3xl ${bigBody} text-[#DED6C1]`}>
          Miliki toko sendiri dan jualan secara online, offline, atau keduanya.
        </p>
        <FeatureBubbles />
      </Section>

      {/* 5. Stories */}
      <Section id="products">
        <h2 className={`mb-12 max-w-5xl ${bigHeading}`} style={display}>
          <HoverWords text="Dirancang untuk setiap pelaku usaha, dari warung hingga perusahaan." accent={["warung", "perusahaan."]} replayAccent />
        </h2>
       <StoryRow />
      </Section>

      {/* 6. Assistant: one big dark card, text bottom-left, video blended in on the right */}
      <Section>
        <AssistantCard />
      </Section>

      {/* 7. Integrations: two rows of tool chips gliding in opposite directions (no buttons) */}
      <Section>
        <h2 className={`mb-6 max-w-4xl ${bigHeading}`} style={display}>
          <HoverWords text="Semua kebutuhan tokomu, terhubung." />
        </h2>
        <p className={`mb-14 max-w-2xl ${bigBody} text-[#DED6C1]`}>
          Pengiriman, notifikasi, ulasan, sampai laporan. Semua alat yang kamu butuhkan bekerja bersama dalam satu
          tempat.
        </p>
        <IntegrationMarquee />
      </Section>

      {/* 8. Built for what comes next: dark card with three real features (no buttons) */}
      <Section>
        <FutureCard />
      </Section>
      </div>

      {/* 9. Transition line: words light up one by one as you scroll past */}
      <ScrollRevealLine
        text="Dari dapur rumah sampai cabang kedua, semuanya dimulai dari satu tautan."
        accent={["satu", "tautan."]}
      />

      {/* 10. Store link: a browser-style bar that types out example store addresses */}
      <Section>
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <h2 className={`mb-6 ${bigHeading}`} style={display}>
              <HoverWords text="Tokomu punya alamatnya sendiri." accent={["alamatnya"]} replayAccent accentGradient={ACCENT_GRADIENT_WARM} />
            </h2>
            <p className={`max-w-xl ${bigBody} text-muted`}>
              Setiap toko mendapat tautan etalase pribadi. Bagikan di WhatsApp, Instagram, atau tempel di gerobakmu.
            </p>
          </div>
          <StoreLinkDemo />
        </div>
      </Section>

      {/* 11. Steps: timeline that fills in as it scrolls into view, with a small preview per step */}
      <Section>
        <h2 className={`mb-14 max-w-4xl ${bigHeading}`} style={display}>
          <HoverWords text="Mulai jualan dalam tiga langkah." accent={["tiga"]} replayAccent accentGradient={ACCENT_GRADIENT_WARM} />
        </h2>
        <StepsTimeline />
      </Section>

      {/* 12. FAQ as a chat + final CTA */}
      <Section id="faq">
        <div className="mx-auto max-w-3xl">
          <div className="mb-12 text-center">
            <h2 className={`mb-4 ${bigHeading}`} style={display}>
              <HoverWords text="Pertanyaan yang sering muncul." accent={["sering"]} replayAccent accentGradient={ACCENT_GRADIENT_WARM} />
            </h2>
            <p className={`mx-auto max-w-xl ${bigBody} text-muted`}>Klik pertanyaannya, kami jawab langsung di sini.</p>
          </div>

          <FaqChat />

          <div className="mt-14 flex flex-col items-center gap-4 text-center">
            <p className="text-lg text-muted">Siap buka tokomu sendiri?</p>
            <Pill
              size="lg"
              to={sellerCtaTo}
              className={
                "duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-1 hover:scale-[1.05] " +
                "hover:shadow-[0_18px_36px_-14px_rgba(28,26,23,0.55)] active:translate-y-0 active:scale-100 " +
                "motion-reduce:hover:translate-y-0 motion-reduce:hover:scale-100"
              }
            >
              {isAuthenticated ? sellerLabel : "Buka Tokomu Sekarang"}
            </Pill>
          </div>
        </div>
      </Section>

      {/* 13. Footer */}
      <footer className="border-t border-line py-16">
        <div className={container}>
          <div className="grid gap-10 md:grid-cols-4">
            <Logo className="h-[72px] w-auto self-start" />
            {FOOTER_COLS.map((col) => (
              <div key={col.title}>
                <p className="mb-4 font-bold">{col.title}</p>
                <ul className="space-y-3 text-muted">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      {l.to ? (
                        <Link to={l.to} className="hover:text-ink">{l.label}</Link>
                      ) : l.external ? (
                        <a href={l.href} target="_blank" rel="noreferrer" className="hover:text-ink">{l.label}</a>
                      ) : l.href.startsWith("#") ? (
                        <a href={l.href} onClick={(e) => scrollToSection(e, l.href)} className="hover:text-ink">{l.label}</a>
                      ) : (
                        <a href={l.href} className="hover:text-ink">{l.label}</a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Bottom bar: copyright and socials */}
          <div className="mt-14 flex flex-col gap-4 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">© {new Date().getFullYear()} By. Dibuat oleh RE:SYNC.</p>
            <a
              href={LINKEDIN_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="LinkedIn RE:SYNC"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line text-muted transition hover:border-ink hover:text-ink"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3zM9 9h3.8v1.7h.05c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.78 2.65 4.78 6.1V21h-4v-5.3c0-1.26-.02-2.9-1.76-2.9-1.77 0-2.04 1.38-2.04 2.8V21H9z" />
              </svg>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}