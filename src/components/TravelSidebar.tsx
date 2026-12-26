"use client";

import { useMemo, useRef, useState } from "react";
import originalCatalogue from "@/data/travelPhotoStore.json";
import {
  downloadArchiveBackup,
  restoreArchiveBackup,
  travelArchive,
  useArchiveVersion,
} from "@/lib/travelArchive";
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
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const { visits, summary, reviews, route } = useTravelJournal();

  const handleExportBackup = async () => {
    try {
      const count = await downloadArchiveBackup();
      setBackupNotice(count > 0 ? `已导出 ${count} 张本机照片备份` : "已导出空备份（当前仅含示例记录）");
    } catch (err) {
      setBackupNotice(err instanceof Error ? err.message : "备份导出失败");
    }
  };

  const handleImportBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      const { imported, skipped } = await restoreArchiveBackup(file);
      setBackupNotice(`恢复完成：导入 ${imported} 张${skipped ? `，跳过 ${skipped} 张` : ""}`);
    } catch (err) {
      setBackupNotice(err instanceof Error ? err.message : "备份导入失败");
    } finally {
      if (backupInputRef.current) backupInputRef.current.value = "";
    }
  };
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
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        padding: "9px 16px 12px",
        borderTop: "1px solid rgba(34, 62, 58, 0.12)",
        background: "rgba(34, 62, 58, 0.03)",
        fontSize: 11,
        color: "#3a5550",
      }}
    >
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 500 }}>
        {backupNotice ?? "本机档案备份（JSON）"}
      </span>
      <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
        <button
          type="button"
          onClick={() => void handleExportBackup()}
          style={{
            padding: "4px 10px",
            borderRadius: 6,
            border: "1px solid rgba(25, 118, 98, 0.36)",
            background: "rgba(25, 118, 98, 0.10)",
            color: "#156352",
            fontWeight: 600,
            cursor: "pointer",
            fontSize: 11,
          }}
        >
          导出
        </button>
        <button
          type="button"
          onClick={() => backupInputRef.current?.click()}
          style={{
            padding: "4px 10px",
            borderRadius: 6,
            border: "1px solid rgba(168, 112, 32, 0.36)",
            background: "rgba(186, 128, 38, 0.11)",
            color: "#8a5a12",
            fontWeight: 600,
            cursor: "pointer",
            fontSize: 11,
          }}
        >
          恢复
        </button>
        <input
          ref={backupInputRef}
          type="file"
          accept="application/json,.json"
          style={{ display: "none" }}
          onChange={(e) => void handleImportBackup(e.target.files?.[0])}
        />
      </div>
    </div>
  </aside>;
}
