"use client";

import { motion } from "framer-motion";
import { Activity, MapPin, Navigation, ShieldCheck, Wrench } from "lucide-react";

export function HeroScene() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden road-sheen" aria-hidden="true">
      <div className="hero-grid absolute inset-0 opacity-70" />
      <motion.div
        className="absolute left-[8%] top-[18%] hidden rounded-lg border border-white/20 bg-white/12 px-4 py-3 text-white shadow-2xl backdrop-blur-lg md:block"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.7 }}
      >
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-white text-primary">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-medium text-white/70">Verified partner</p>
            <p className="text-sm font-semibold">ETA locked at 9 min</p>
          </div>
        </div>
      </motion.div>

      <motion.div
        className="absolute right-[9%] top-[24%] hidden rounded-lg border border-white/20 bg-white/12 px-4 py-3 text-white shadow-2xl backdrop-blur-lg lg:block"
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45, duration: 0.7 }}
      >
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-amber-400 text-slate-950">
            <Activity className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-medium text-white/70">Live request</p>
            <p className="text-sm font-semibold">Battery jump start</p>
          </div>
        </div>
      </motion.div>

      <div className="absolute bottom-0 left-1/2 h-[44%] w-[130%] -translate-x-1/2 rounded-t-[45%] bg-slate-950/70 shadow-[0_-40px_120px_rgba(15,23,42,0.45)]" />
      <div className="absolute bottom-[17%] left-0 h-2 w-full road-lines opacity-80" />
      <div className="absolute bottom-[22%] left-0 h-px w-full bg-white/20" />
      <div className="absolute bottom-[12%] left-0 h-px w-full bg-white/16" />

      <motion.div
        className="absolute bottom-[18%] right-[18%] h-20 w-52 rounded-[26px_34px_18px_18px] bg-white shadow-[0_24px_50px_rgba(0,0,0,0.35)] md:h-24 md:w-64"
        initial={{ x: 90, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ delay: 0.35, duration: 0.8, type: "spring" }}
      >
        <div className="absolute -top-10 left-14 h-14 w-28 rounded-t-[42px] bg-blue-500 md:left-18 md:w-34" />
        <div className="absolute -top-5 left-20 h-9 w-20 rounded-t-3xl bg-sky-100/95 md:left-28" />
        <div className="absolute left-5 top-5 h-4 w-12 rounded-full bg-amber-300" />
        <div className="absolute right-4 top-7 h-4 w-7 rounded-full bg-red-400" />
        <div className="absolute -bottom-4 left-8 h-10 w-10 rounded-full border-[7px] border-slate-950 bg-slate-600" />
        <div className="absolute -bottom-4 right-8 h-10 w-10 rounded-full border-[7px] border-slate-950 bg-slate-600" />
      </motion.div>

      <motion.div
        className="absolute bottom-[34%] right-[8%] hidden h-20 w-36 rounded-lg bg-amber-400 shadow-[0_20px_60px_rgba(245,158,11,0.35)] md:block"
        animate={{ x: [-16, 10, -16] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
      >
        <div className="absolute -top-8 left-7 h-8 w-20 rounded-t-lg bg-white" />
        <div className="absolute left-4 top-5 h-3 w-10 rounded bg-slate-950/70" />
        <div className="absolute -bottom-3 left-5 h-8 w-8 rounded-full border-[6px] border-slate-950 bg-slate-500" />
        <div className="absolute -bottom-3 right-5 h-8 w-8 rounded-full border-[6px] border-slate-950 bg-slate-500" />
      </motion.div>

      <motion.div
        className="absolute bottom-[39%] left-[45%] hidden h-16 w-16 rounded-full border border-white/25 bg-white/10 text-white shadow-2xl backdrop-blur-md md:grid md:place-items-center"
        animate={{ y: [0, -14, 0], scale: [1, 1.05, 1] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
      >
        <Wrench className="h-7 w-7" />
      </motion.div>

      <div className="absolute left-[58%] top-[46%] hidden h-1 w-72 origin-left rounded-full bg-green-400/80 route-pulse md:block" />
      <MapPin className="absolute left-[55%] top-[42%] hidden h-9 w-9 text-green-300 drop-shadow-2xl md:block" />
      <Navigation className="absolute left-[77%] top-[45%] hidden h-8 w-8 text-amber-300 drop-shadow-2xl md:block" />
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950/78 via-slate-950/34 to-slate-950/14" />
    </div>
  );
}
