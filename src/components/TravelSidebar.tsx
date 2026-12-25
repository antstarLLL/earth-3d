"use client";

import { useMemo, useState } from "react";
import originalCatalogue from "@/data/travelPhotoStore.json";
import { travelArchive, useArchiveVersion } from "@/lib/travelArchive";
import { downloadTravelFootprintPoster } from "@/utils/posterGenerator";
import { buildTravelJournal } from "@/utils/travelReview";
import AtlasIcon from "./AtlasIcon";
import { Fireflies, MountainPrint, PostRoute } from "./AtlasOrnaments";
import TravelReview, { TravelMetrics } from "./TravelReview";
import "@/styles/travel-review.css";

const illustrated = new Set(["330000", "440000", "370000"]);

function useTravelJournal() {
  const version = useArchiveVersion();
  // The archive keeps its object identity while its external-store revision changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => buildTravelJournal(travelArchive, originalCatalogue), [version]);
}

export function useTravelSummary() {
  return useTravelJournal().summary;
}

export function exportPoster() {
  const { visits, summary } = buildTravelJournal(travelArchive, originalCatalogue);
  downloadTravelFootprintPoster(visits.reverse(), summary.photoCount);
}

type Props = {
  onClose: () => void;
  onVisit: (province: string) => void;
  onReplay: () => void;
  onFilm: () => void;
  onPhotos: () => void;
  onLightFootprints: (route: string[]) => void;
  selected: string | null;
};

export default function TravelSidebar({ onClose, onVisit, onReplay, onFilm, onPhotos, onLightFootprints, selected }: Props) {
  const [query, setQuery] = useState("");
  const [annual, setAnnual] = useState(false);
  const [year, setYear] = useState<string>();
  const { visits, summary, reviews, route } = useTravelJournal();
  const review = reviews.find(review => review.year === year) ?? reviews[0];
  const lightRoute = annual ? review?.stops.map(stop => stop.provinceName) ?? [] : route;
  const search = query.trim();
  const results = visits.filter(visit => (visit.provinceName + visit.locations).includes(search));
  return <aside className="travel-sidebar" aria-label="旅行手记">
    <header>
      <span><AtlasIcon name="rose" /></span>天枢
      <button onClick={onClose} aria-label="收起足迹"><AtlasIcon name="x" /></button>
    </header>
    <h2 className="travel-journal-title">我的足迹<PostRoute /></h2>
    <div className="travel-journal-switch" role="group" aria-label="足迹视图">
      <button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>足迹总览</button>
      <button type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>年度回顾</button>
    </div>
    <div className="travel-journal-body" key={annual ? "annual" : "overview"}>
      {annual ? <TravelReview reviews={reviews} review={review} onChangeYear={setYear} onVisit={onVisit} /> : <>
        <TravelMetrics summary={summary} />
        <label className="travel-journal-search">
          <AtlasIcon name="search" />
          <input type="search" value={query} aria-label="查找足迹" placeholder="查找地点"
            onChange={e => setQuery(e.target.value)} />
        </label>
        <div className="travel-stops">
          {results.map(({ provinceName, lastVisit, adcode, photoCount, cover }) =>
            <button key={provinceName} aria-current={selected === provinceName} onClick={() => onVisit(provinceName)}>
              <i />
              {cover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img width="72" height="72" loading="lazy" alt="" src={cover} style={{objectFit: "cover"}} />
              ) : illustrated.has(adcode) ?
                // eslint-disable-next-line @next/next/no-img-element
                <img width="72" height="72" alt="" src={`/assets/places/${adcode}.svg`} /> :
                <span className="travel-placeholder"><AtlasIcon name="album" /></span>}
              <span><strong>{provinceName.replace(/省$|市$/, "")}</strong>
                <small>{lastVisit?.replaceAll("-", ".") ?? "日期待补"}　{photoCount} 张</small></span>
              <AtlasIcon name="next" />
            </button>)}
          {!results.length && <p className="travel-journal-empty">{search ? "没有找到匹配的足迹" : "还没有旅行记录"}</p>}
        </div>
      </>}
    </div>
    <div className="travel-journal-actions">
      <button className="travel-light" disabled={!lightRoute.length} onClick={() => onLightFootprints(lightRoute)}>
        <AtlasIcon name="rose" />{annual ? "点亮年度足迹" : "点亮足迹"}
      </button>
      <button className="travel-play" disabled={!summary.visitCount} onClick={onReplay}>
        <AtlasIcon name="play" />回放旅程<MountainPrint /><Fireflies />
      </button>
    </div>
    <footer className="travel-journal-footer">
      <button onClick={onPhotos}><AtlasIcon name="album" />照片管理</button>
      <button onClick={onFilm}><AtlasIcon name="film" />回忆电影</button>
      <button disabled={!summary.visitCount} onClick={exportPoster}><AtlasIcon name="download" />足迹海报</button>
    </footer>
  </aside>;
}
