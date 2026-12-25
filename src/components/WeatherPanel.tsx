import cities from "@/data/weatherCities.json";
import { periods, type WeatherView } from "@/lib/weather";

const labels = { observed: "机场实况", current: "当前估算", 3: "+3h", 6: "+6h", 12: "+12h" };
const directions = ["北","东北","东","东南","南","西南","西","西北"];
const clock = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
});

type Props = {
  view: WeatherView;
  onChange: (view: WeatherView) => void;
  onRefresh: () => void;
  loading: boolean;
};

export default function WeatherPanel({ view, onChange, onRefresh, loading }: Props) {
  const { station, period, report } = view;
  const frame = report.frames[period];
  const point = frame[station];
  const observed = period === "observed";
  const wind = !point.speed ? "静风" : (point.from == null ? "风向不定" :
    directions[Math.round(point.from / 45) % 8] + "风") + " " + point.speed.toFixed(1) + " m/s";
  const condition = point.snow && point.rain ? "雨夹雪" : point.snow ? "雪" : point.rain ? "雨" :
    observed ? "未报雨雪" : "无降水";
  return <>
    <div className="sky-location">
      <select aria-label="气象城市" value={station} onChange={e => onChange({ ...view, station: e.target.value })}>
        {cities.map(c => <option key={c.station} value={c.station} disabled={!frame[c.station]}>
          {c.city}{!frame[c.station] && " · 暂缺"}
        </option>)}
      </select>
      <span>{point.temperature.toFixed(1)}°C</span>
      <span>{condition}</span>
    </div>
    <div className="sky-periods">
      {periods.map(id => <button key={id} aria-pressed={period === id}
        disabled={!report.frames[id][station]} onClick={() => onChange({ ...view, period:id })}>
        {labels[id]}
      </button>)}
    </div>
    <p className="sky-reading">
      {observed ? "观测" : period === "current" ? "估算" : "预报"} · 北京时间 {clock.format(point.time)}<br/>
      {wind}{observed ? " · " + station : " · 云量 " + point.cloud + "%"}<br/>
      {observed ? "机场仅报告降水现象" :
        "前 " + (period === "current" ? "15 分钟" : "1 小时") + "降水 " + point.precipitation + " mm"}
    </p>
    <label><input type="checkbox" checked={view.showWind}
      onChange={e => onChange({ ...view, showWind:e.target.checked })}/> 显示各地风向</label>
    <p className="sky-caption">箭头指向下风处，金色为所选地点。全景按所选地点模拟，远闪和流星为特效。</p>
    {!report.frames.observed[station] && <p className="sky-caption">当地暂缺机场实况</p>}
    {!report.frames.current[station] && <p className="sky-caption">当地暂缺模型估算</p>}
    <div className="sky-source">
      <span>{observed
        ? <a href="https://mesonet.agron.iastate.edu/request/download.phtml" target="_blank" rel="noreferrer">IEM · METAR</a>
        : <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>}
        <br/>{clock.format(report.fetchedAt)} 获取 · 缓存 10 分钟</span>
      <button disabled={loading} onClick={onRefresh}>{loading ? "读取中" : "刷新"}</button>
    </div>
  </>;
}
