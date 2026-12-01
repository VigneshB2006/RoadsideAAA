export function HeroScene() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden road-sheen" aria-hidden="true">
      <div className="hero-grid absolute inset-0 opacity-60" />
      <div className="absolute -right-32 top-12 h-[32rem] w-[32rem] rounded-full bg-blue-200/35 blur-3xl lg:right-[3%] lg:top-[8%]" />
      <div className="absolute -bottom-40 left-[-10rem] h-[28rem] w-[28rem] rounded-full bg-white/80 blur-3xl" />
      <div className="absolute right-[8%] top-[15%] hidden h-[29rem] w-[29rem] rounded-full border border-blue-200/65 lg:block" />
    </div>
  );
}
