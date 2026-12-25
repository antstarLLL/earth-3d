"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { beijingHour, originalSky, type SkySettings } from "@/utils/mapAtmosphere";
import { periods, type WeatherReport } from "@/lib/weather";
import cities from "@/data/weatherCities.json";
import WeatherPanel from "./WeatherPanel";

type Props = {
  value: SkySettings;
  offset: number;
  onChange: Dispatch<SetStateAction<SkySettings>>;
  province: string | null;
  onOffset: (offset: number) => void;
};

const times = [["晨曦",6],["正午",12],["夕照",18],["夜景",22]] as const;
const weather = [["season","随季"],["clear","晴空"],["rain","细雨"],["snow","飞雪"]] as const;
const winds = [["auto","自然"],["east","向东"],["south","向南"],["west","向西"],["north","向北"]] as const;

export default function SkyControls({ value, offset, onChange, onOffset, province }: Props) {
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(Date.now);
  const group = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const request = useRef<AbortController | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => request.current?.abort(), []);

  function manual(reset: boolean) {
    request.current?.abort();
    setLoading(false);
    setFailed(false);
    onChange(reset ? originalSky : { ...value, live: undefined });
    if (reset) onOffset(0);
  }

  async function loadWeather() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setFailed(false);
    try {
      const response = await fetch("/api/weather", {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(16000)]),
      });
      if (!response.ok) throw new Error("Weather unavailable");
      const report: WeatherReport = await response.json();
      const fallback = periods.find(id => Object.keys(report.frames[id]).length);
      if (!fallback) throw new Error("Empty report");
      if (controller.signal.aborted) return;
      onChange(prev => {
        const preferred = prev.live?.station ?? cities.find(c => c.province === province)?.station ?? cities[0].station;
        const mode = prev.live?.period ?? "current";
        const period = report.frames[mode][preferred] ? mode :
          periods.find(id => report.frames[id][preferred]) ?? fallback;
        const station = report.frames[period][preferred] ? preferred : Object.keys(report.frames[period])[0];
        return { ...prev, live: { report, period, station, showWind: prev.live?.showWind ?? true } };
      });
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!group.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    const timer = window.setInterval(() => setNow(Date.now()), 10000);
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", escape, true);
    return () => {
      clearInterval(timer);
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", escape, true);
    };
  }, [open]);
  const hour = beijingHour(now, offset);
  const clock = [Math.floor(hour), Math.floor(hour * 60) % 60].map(n => String(n).padStart(2,"0")).join(":");
  function adjust(hours: number) {
    onOffset(hours);
    onChange({ ...value, solar: true });
  }

  return <div className="map-sky" ref={group}>
    <button className={`hud-icon-btn ${open || value.solar || value.live ? "is-active" : ""}`} ref={trigger}
      title="昼夜与气象" aria-expanded={open} onClick={() => { setNow(Date.now()); setOpen(!open); }}>
      ◐ 昼夜
    </button>
    {open && <section aria-label="昼夜与气象">
      <header><strong>昼夜与气象</strong><small>{value.live ? "天气快照" : "模拟场景"}</small>
        <button aria-label="关闭昼夜面板" onClick={() => setOpen(false)}>×</button>
      </header>
      <div className="sky-modes">
        <button aria-pressed={!value.live} onClick={() => manual(false)}>本地模拟</button>
        <button aria-pressed={!!value.live} disabled={loading} onClick={() => !value.live && loadWeather()}>
          {loading && !value.live ? "正在获取…" : "联网天气"}
        </button>
      </div>
      {failed && <p className="sky-caption" role="status">{value.live ? "刷新失败，保留上次快照" : "天气暂不可用，可继续使用本地模拟"}</p>}
      {value.live ? <WeatherPanel view={value.live} onChange={live => onChange({ ...value, live })}
        onRefresh={loadWeather} loading={loading}/> : <>
      <div className="map-sky-time">北京时间 <time>{clock}</time>
        <button aria-pressed={value.solar && offset === 0} onClick={() => adjust(0)}>跟随现在</button>
      </div>
      <input type="range" min="-12" max="12" step=".5" value={offset} aria-label="与地球同步的时间偏移"
        aria-valuetext={clock} onChange={e => adjust(Number(e.target.value))} />
      <div>{times.map(([name, h]) => <button key={h}
        aria-pressed={value.solar && Math.abs(hour-h) < .5}
        onClick={() => adjust(Math.round(((h - beijingHour(Date.now(),0) + 36) % 24 - 12)*2)/2)}>
        {name}
      </button>)}</div>
      <h4>天气</h4>
      <div>{weather.map(([id,name]) => <button key={id} aria-pressed={value.weather===id}
        onClick={() => onChange({ ...value, weather:id })}>{name}</button>)}</div>
      <h4>风吹向</h4>
      <div>{winds.map(([id,name]) => <button key={id} aria-pressed={value.flow===id}
        onClick={() => onChange({ ...value, flow:id })}>{name}</button>)}</div>
      </>}
      <footer>
        <label><input type="checkbox" checked={value.lightning}
          onChange={e => onChange({ ...value, lightning:e.target.checked })}/> 远闪</label>
        <label><input type="checkbox" checked={value.meteors}
          onChange={e => onChange({ ...value, meteors:e.target.checked })}/> 流星</label>
        <button onClick={() => manual(true)}>恢复原景</button>
      </footer>
    </section>}
  </div>;
}
