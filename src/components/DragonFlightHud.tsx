import type { RefObject } from "react";
import type { DragonFlight, FlightStatus } from "@/utils/dragonFlight";

type Props = {
  controller: RefObject<DragonFlight | null>;
  status: FlightStatus;
};

export default function DragonFlightHud({ controller, status }: Props) {
  const { route, auto, paused, boosting, exiting, station, altitude } = status;
  const message = exiting ? "返回版图" : paused ? "飞行暂停" : auto ? route.title : "自由飞行";
  return (
    <section className="flight" aria-label="御龙飞行">
      <div className="flight__title">
        <span>御龙飞行 · 实景</span>
        <strong aria-live="polite">{message}</strong>
      </div>
      {auto && (
        <ol className="flight__route" aria-label={route.title + "航线"}>
          {route.stops.map((stop, i) => (
            <li key={stop.name} className={i < station ? "passed" : ""}
              aria-current={i === station ? "step" : undefined}>
              {stop.name}
            </li>
          ))}
        </ol>
      )}
      <div className="flight__tools">
        <button type="button" onClick={() => controller.current?.quality()} disabled={exiting}
          title="切换云雾和水花画质" aria-label="流畅模式" aria-pressed={status.reduced}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 7 9-5 9 5-9 5zM3 12l9 5 9-5M3 17l9 5 9-5" /></svg>
          {status.reduced ? "流畅" : "精细"}
        </button>
        <button type="button" onClick={() => controller.current?.exit()}
          title="退出飞行 (Esc)" disabled={exiting}>退出飞行 <kbd>Esc</kbd></button>
      </div>
      <div className="flight__height" aria-label={`高度 ${altitude} 档`}>
        <span>高度</span>
        {Array.from({ length: 7 }, (_, i) => <i key={i} className={i < altitude ? "lit" : ""} />)}
        <button type="button" aria-pressed={altitude === 1} disabled={exiting}
          onClick={() => controller.current?.skim()} title={altitude === 1 ? "恢复原高度" : "降至最低档，贴近江面时带起水雾"}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 9q3-4 6 0t6 0 6 0 5 0M1 16q3-4 6 0t6 0 6 0 5 0" /></svg>
          掠水
        </button>
      </div>
      <small className="flight__credit">影像 ESA WorldCover 2021 · Sentinel-2 <br />地形 Mapzen · USGS / SRTM</small>
      <div className="flight__dock">
        <div className="flight__controls">
          <button type="button" aria-pressed={auto} disabled={exiting}
            onClick={() => controller.current?.mode(true)}>自动巡航</button>
          <button type="button" aria-pressed={!auto} disabled={exiting}
            onClick={() => controller.current?.mode(false)}>手动御龙</button>
          <span />
          <button type="button" className="flight__boost" aria-pressed={boosting} disabled={exiting || paused}
            onClick={() => controller.current?.boost(true)} title="按住 Shift 加速">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m2 3 5 5-5 5m7-10 5 5-5 5" /></svg>
            加速
          </button>
          <button type="button" disabled={exiting || status.entering} onClick={() => controller.current?.pause()} title="空格暂停或继续">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d={paused ? "M4 2 13 8 4 14Z" : "M5 2v12M11 2v12"} />
            </svg>
            {paused ? "继续" : "暂停"}
          </button>
        </div>
        <p>{auto ? "点击画面接管" : "鼠标左右转向"}　·　滚轮调高度　·　Shift 加速　·　空格暂停</p>
      </div>
    </section>
  );
}
