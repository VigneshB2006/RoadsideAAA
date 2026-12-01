import { Car, MapPin, ShieldCheck, Wrench } from "lucide-react";

export function HeroScene() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden road-sheen" aria-hidden="true">
      <div className="hero-grid absolute inset-0 opacity-80" />
      <div className="absolute right-[7%] top-[14%] hidden h-[25rem] w-[25rem] rounded-full border border-blue-200/70 bg-white/25 lg:block" />
      <div className="absolute right-[13%] top-[21%] hidden h-[18rem] w-[18rem] rounded-full border border-blue-200/70 lg:block" />
      <div className="absolute right-[18%] top-[27%] hidden h-[12rem] w-[12rem] rounded-full border border-dashed border-blue-300 lg:block" />
      <div className="absolute right-[27%] top-[37%] hidden h-1 w-44 rotate-[-24deg] rounded-full bg-blue-300/80 lg:block" />
      <div className="absolute right-[42%] top-[28%] hidden text-primary lg:block">
        <MapPin className="h-8 w-8" />
      </div>
      <div className="absolute right-[12%] top-[47%] hidden text-primary lg:block">
        <MapPin className="h-8 w-8" />
      </div>
      <div className="absolute right-[22%] top-[35%] hidden h-16 w-16 place-items-center rounded-2xl border border-blue-100 bg-white text-primary shadow-lg lg:grid">
        <Car className="h-8 w-8" />
      </div>
      <div className="absolute right-[9%] bottom-[15%] hidden items-center gap-3 rounded-xl border border-blue-100 bg-white/90 px-4 py-3 text-blue-900 shadow-lg lg:flex">
        <span className="grid h-10 w-10 place-items-center rounded-lg bg-blue-50 text-primary">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <span className="grid h-10 w-10 place-items-center rounded-lg bg-blue-50 text-primary">
          <Wrench className="h-5 w-5" />
        </span>
        <span className="text-sm font-semibold">Trusted roadside partners</span>
      </div>
    </div>
  );
}
