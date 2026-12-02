const NAV_LINKS = ["Why us", "Products", "Pricing", "Enterprise"];

// Shared horizontal gutter (the wide side margins)
const gutter = "px-5 lg:px-[clamp(20px,12.6vw,243px)]";

const pillBase =
  "inline-flex items-center gap-2.5 whitespace-nowrap rounded-full font-semibold " +
  "transition-transform duration-150 hover:-translate-y-px " +
  "motion-reduce:transition-none motion-reduce:hover:translate-y-0 " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-300";

const pillVariants = {
  solid: "bg-white text-black",
  outline: "border-2 border-white/90 bg-black/15 text-white",
};

const pillSizes = {
  md: "h-11 px-6 text-base",
  lg: "h-14 px-[26px] text-lg",
};

function Pill({ variant = "solid", size = "md", className = "", ...props }) {
  return (
    <a
      className={`${pillBase} ${pillVariants[variant]} ${pillSizes[size]} ${className}`}
      {...props}
    />
  );
}

export default function HeroTailwind() {
  return (
    <div className="bg-[#02080a] font-sans text-white antialiased">
      <header
        className={`relative isolate grid min-h-svh grid-rows-[80px_1fr_auto] overflow-hidden pb-20 ${gutter}`}
      >
        {/* Background media: replace with <video> or <img className="h-full w-full object-cover" /> */}
        <div className="absolute inset-0 -z-20 bg-[radial-gradient(60%_70%_at_70%_45%,#3a4a55_0%,transparent_60%),linear-gradient(180deg,#050b10_0%,#07121a_100%)]" />

        {/* Dark overlay for text legibility */}
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(0,0,0,.65)_0%,rgba(0,0,0,.15)_55%,rgba(0,0,0,.35)_100%)]" />

        {/* Nav */}
        <nav className="row-start-1 flex items-center gap-8 pt-6" aria-label="Main">
          <a href="/" className="text-[28px] font-bold italic tracking-[-0.02em]">
            brand
          </a>

          <ul className="hidden items-center gap-8 text-base font-medium lg:flex">
            {NAV_LINKS.map((label) => (
              <li key={label}>
                <a href="#">{label}</a>
              </li>
            ))}
            <li>
              <Pill variant="outline" href="#">
                Fall &apos;26 Edition
              </Pill>
            </li>
          </ul>

          <div className="ml-auto flex items-center gap-7 font-medium">
            <a href="#">Log in</a>
            <Pill href="#">Start for free</Pill>
          </div>
        </nav>

        {/* Hero content, pinned to the bottom row */}
        <div className="row-start-3 flex flex-col items-start gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="mb-8 text-[clamp(48px,7vw,100px)] font-medium leading-[1.05] tracking-[-0.035em]">
              Be the next
              <br />
              AI all-star
            </h1>
            <p className="mb-10 text-[clamp(18px,1.6vw,24px)] leading-[1.35] tracking-[-0.01em]">
              Dream big and build fast on our platform.
              <br />
              The world&apos;s best commerce platform.
            </p>
            <Pill size="lg" href="#">
              Start for free
            </Pill>
          </div>

          <Pill variant="outline" size="lg" href="#">
            Start with your agent
          </Pill>
        </div>
      </header>

      {/* Next section tucked under the hero with rounded top corners */}
      <main>
        <section className={`-mt-12 rounded-t-[48px] bg-black pt-20 pb-[120px] ${gutter}`}>
          <h2 className="max-w-[1100px] text-[clamp(36px,5vw,72px)] font-medium leading-[1.1] tracking-[-0.03em]">
            Sell everywhere people shop.{" "}
            <span className="text-white/45">Online and in person.</span>
          </h2>
        </section>
      </main>
    </div>
  );
}


