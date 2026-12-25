"use client";

import { useState } from "react";
import { travelArchive } from "@/lib/travelArchive";
import { downloadTravelFootprintPoster } from "@/utils/posterGenerator";
import AtlasIcon from "./AtlasIcon";
import { Fireflies, MountainPrint, PostRoute } from "./AtlasOrnaments";

const visits = Object.entries(travelArchive)
  .filter(([, data]) => data.visited)
  .map(([provinceName, { lastVisit, cityCount, photoCount, adcode, cities }]) => ({
    provinceName, lastVisit, cityCount, photoCount, adcode,
    locations: Object.keys(cities).join("、"),
  }))
  .sort((a, b) => (b.lastVisit ?? "").localeCompare(a.lastVisit ?? ""));

const illustrated = new Set(["330000", "440000", "370000"]);
export const visitCount = visits.length;
export const photoCount = visits.reduce((n, item) => n + item.photoCount, 0);

export function exportPoster() {
  downloadTravelFootprintPoster([...visits].reverse(), photoCount);
}

type Props = {
  onClose: () => void;
  onVisit: (province: string) => void;
  onReplay: () => void;
  onFilm: () => void;
  selected: string | null;
};

export default function TravelSidebar({ onClose, onVisit, onReplay, onFilm, selected }: Props) {
  const [query, setQuery] = useState("");
  const results = visits.filter(v => (v.provinceName + v.locations).includes(query.trim()));
  return <aside className="travel-sidebar" aria-label="旅行手记">
    <header>
      <span><AtlasIcon name="rose" /></span>天枢
      <button onClick={onClose} aria-label="收起足迹"><AtlasIcon name="x" /></button>
    </header>
    <label>
      <AtlasIcon name="search" />
      <input type="search" value={query} aria-label="查找足迹" placeholder="查找地点"
        onChange={e => setQuery(e.target.value)} />
    </label>
    <h2>我的足迹<PostRoute /></h2>
    <p>去过 {visitCount} 个省，留下 {photoCount} 张照片</p>
    <div className="travel-stops">
      {results.map(({ provinceName, lastVisit, adcode, photoCount }) =>
        <button key={provinceName} aria-current={selected === provinceName} onClick={() => onVisit(provinceName)}>
          <i />
          {illustrated.has(adcode) ?
            // eslint-disable-next-line @next/next/no-img-element
            <img width="72" height="72" alt="" src={`/assets/places/${adcode}.svg`} /> :
            <span className="travel-placeholder"><AtlasIcon name="album" /></span>}
          <span><strong>{provinceName.replace(/省$|市$/, "")}</strong>
            <small>{lastVisit?.replace("-", ".") ?? "日期待补"}　{photoCount} 张</small></span>
          <AtlasIcon name="next" />
        </button>)}
      {!results.length && <p>{query ? "没有找到匹配的足迹" : "还没有旅行记录"}</p>}
    </div>
    <button className="travel-play" disabled={!visitCount} onClick={onReplay}>
      <AtlasIcon name="play" />回放旅程<MountainPrint /><Fireflies />
    </button>
    <footer>
      <button onClick={onFilm}><AtlasIcon name="film" />回忆电影</button>
      <button disabled={!visitCount} onClick={exportPoster}><AtlasIcon name="album" />足迹海报</button>
    </footer>
  </aside>;
}
