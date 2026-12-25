"use client";

import type { CountryInfo } from "@/data/countryInfo";

type CountryInfoPanelProps = {
  info: CountryInfo;
  emoji?: string;
  visible: boolean;
};

export default function CountryInfoPanel({
  info,
  emoji,
  visible,
}: CountryInfoPanelProps) {
  if (!visible) return null;

  return (
    <div className="pointer-events-none absolute bottom-4 right-4 z-30 w-[min(100%,280px)]">
      <div className="overflow-hidden rounded-2xl border border-cyan-400/30 bg-[#0a1628]/95 shadow-[0_0_40px_rgba(0,200,255,0.15)] backdrop-blur-md">
        <div className="border-b border-white/10 bg-gradient-to-r from-cyan-500/10 to-amber-500/5 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{info.flag}</span>
            <div>
              <h3 className="text-lg font-semibold text-white">{info.nameZh}</h3>
              <p className="text-xs text-cyan-200/70">{info.name}</p>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2 px-4 py-3 text-xs">
          <div>
            <p className="text-slate-400">首都</p>
            <p className="font-medium text-slate-100">{info.capital}</p>
          </div>
          <div>
            <p className="text-slate-400">地区</p>
            <p className="font-medium text-slate-100">{info.region}</p>
          </div>
          <div className="col-span-2">
            <p className="text-slate-400">人口</p>
            <p className="font-medium text-slate-100">{info.population}</p>
          </div>
          <div className="col-span-2">
            <p className="text-slate-400">面积</p>
            <p className="font-medium text-slate-100">{info.area}</p>
          </div>
        </div>
        {emoji && (
          <div className="flex items-center justify-center border-t border-white/10 bg-amber-400/10 py-3 text-2xl">
            {emoji}
          </div>
        )}
      </div>
    </div>
  );
}
