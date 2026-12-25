"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LANDMARK_PROVINCES, type LandmarkProvince } from "@/utils/landmarkStops";
import { chronological, initialShots, loadStill, makeShot, photosFor, type FilmShot } from "@/utils/filmShots";
import { filmLength, type FilmPlayback, type FilmPlayer } from "@/utils/travelFilm";
import { filmFormat, recordFilm } from "@/utils/filmRecorder";
import { TOUR_STOP_SECONDS } from "@/utils/dragonTour";
import { readPhotoMetadata } from "@/utils/exifGpsParser";
import "@/styles/travel-film.css";

type Props = {
  connect: (playback: FilmPlayback) => { player: FilmPlayer; dispose: () => void };
  locate: (lng: number, lat: number) => LandmarkProvince | null;
  onClose: () => void;
};

const clock = (t: number) => [Math.floor(t / 60), Math.floor(t % 60)]
  .map(v => String(v).padStart(2, "0")).join(":");

export default function TravelFilm({ connect, locate, onClose }: Props) {
  const modal = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const session = useRef<ReturnType<Props["connect"]> | null>(null);
  const stopRecorder = useRef<ReturnType<typeof recordFilm> | null>(null);
  const revision = useRef<symbol | null>(null);
  const urls = useRef(new Set<string>());
  const [format] = useState(filmFormat);
  const [shots, setShots] = useState(initialShots);
  const [selected, setSelected] = useState(0);
  const [portrait, setPortrait] = useState(false);
  const [time, setTime] = useState(0);
  const [status, setStatus] = useState<"loading" | "playing" | "paused" | "edited" | "ended" | "recording">("loading");
  const [message, setMessage] = useState("");
  const [importing, setImporting] = useState(false);
  const current = shots[selected];
  const photos = photosFor(current.province);
  const recording = status === "recording";
  const busy = recording || status === "loading" || importing;
  const total = filmLength(shots.length);
  const active = Math.floor(time / TOUR_STOP_SECONDS);

  const play = useCallback(async (list: FilmShot[], vertical: boolean, start = 0, record = false) => {
    const request = Symbol();
    revision.current = request;
    setStatus("loading");
    setMessage("");
    const cues = await Promise.all(list.map(async shot => ({ ...shot, still: await loadStill(shot) })));
    const output = canvas.current;
    if (!output || revision.current !== request) return;
    session.current?.dispose();
    output.width = vertical ? 720 : 1280;
    output.height = vertical ? 1280 : 720;
    setTime(start * TOUR_STOP_SECONDS);
    session.current = connect({
      canvas: output, cues, start,
      onTime: seconds => {
        setTime(seconds);
        setSelected(Math.min(list.length - 1, Math.floor(seconds / TOUR_STOP_SECONDS)));
      },
      onEnd: () => {
        if (stopRecorder.current) stopRecorder.current(true);
        else setStatus("ended");
      },
    });
    if (record) {
      try {
        stopRecorder.current = recordFilm(output, error => {
          stopRecorder.current = null;
          setStatus("ended");
          setMessage(error || "已生成视频，请查看浏览器下载列表");
        });
      } catch (e) {
        setMessage(e instanceof Error ? e.message : "无法启动录制");
        setStatus("playing");
        return;
      }
    }
    setStatus(record ? "recording" : "playing");
  }, [connect]);

  const cancelExport = useCallback(() => {
    stopRecorder.current?.(false);
    stopRecorder.current = null;
    if (session.current) session.current.player.paused = true;
    setStatus("paused");
    setMessage("已取消导出");
  }, []);

  useEffect(() => {
    const dialog = modal.current!;
    const files = urls.current;
    dialog.showModal();
    void play(initialShots(), false);
    const hide = () => {
      if (document.hidden && stopRecorder.current) {
        cancelExport();
        setMessage("切到后台已停止录制，请保持页面可见后重新导出");
      }
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      revision.current = null;
      document.removeEventListener("visibilitychange", hide);
      stopRecorder.current?.(false);
      session.current?.dispose();
      files.forEach(url => URL.revokeObjectURL(url));
      dialog.close();
    };
  }, [cancelExport, play]);

  function edit(next: FilmShot[], index = selected) {
    if (session.current) session.current.player.paused = true;
    setShots(next);
    setSelected(index);
    setStatus("edited");
    setMessage("");
  }

  function replace(shot: FilmShot) {
    edit(shots.map((s, i) => i === selected ? shot : s));
  }

  function move(delta: number) {
    const next = [...shots], index = selected + delta;
    next.splice(index, 0, ...next.splice(selected, 1));
    edit(next, index);
  }

  function toggle() {
    if (busy) return;
    if (!session.current || status === "edited" || status === "ended") {
      void play(shots, portrait);
      return;
    }
    const pause = status === "playing";
    session.current.player.paused = pause;
    setStatus(pause ? "paused" : "playing");
  }

  async function importPhoto(file: File) {
    const request = revision.current;
    if (status === "playing") toggle();
    setImporting(true);
    const url = URL.createObjectURL(file);
    urls.current.add(url);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const exif = await readPhotoMetadata(file).catch(() => null);
      if (request !== revision.current) return;
      const province = exif?.lng != null && exif.lat != null ? locate(exif.lng, exif.lat) : null;
      const date = exif?.dateStr || "";
      const shot = province && province !== current.province ? makeShot(province) : current;
      replace({ ...shot, date, photo: { url, date, title: file.name, location: province ?? "" } });
      setMessage(province ? "按照片定位匹配到" + province : "未匹配到定位，已放在当前站，可手动修改省份");
    } catch {
      URL.revokeObjectURL(url);
      urls.current.delete(url);
      setMessage("图片无法读取，请换一张 JPG、PNG 或 WebP 照片");
    } finally {
      setImporting(false);
    }
  }

  return (
    <dialog className="film" ref={modal} aria-label="旅行回忆电影"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onDrop={event => { event.preventDefault(); event.stopPropagation(); }}
      onKeyDown={event => {
        if (event.code === "Space" && event.target === canvas.current) {
          event.preventDefault();
          toggle();
        }
      }}>
      <header>
        <div><small>天枢　/　私人影集</small><h2>旅行回忆电影</h2></div>
        <div className="film-row">
          {[false, true].map(v => <button key={String(v)} aria-pressed={portrait === v} disabled={busy}
            onClick={() => { setPortrait(v); void play(shots, v); }}>{v ? "9∶16" : "16∶9"}</button>)}
          <button aria-label="关闭电影" onClick={onClose}>关闭 ×</button>
        </div>
      </header>
      <div className="film-body">
        <section>
          <div className="film-screen">
            <canvas ref={canvas} tabIndex={0} aria-label="电影预览，空格暂停或继续" onClick={toggle} />
            {status === "loading" && <span>正在准备影像…</span>}
            {status === "edited" && <span>分镜已修改，点击画面重新预览</span>}
          </div>
          <div className="film-transport film-row">
            <button disabled={busy} onClick={toggle}>{status === "playing" ? "Ⅱ 暂停" : status === "paused" ? "▶ 继续" : "▶ 播放"}</button>
            <button disabled={busy} onClick={() => void play(shots, portrait)}>从头预览</button>
            <time>{clock(time)} / {clock(total)}</time>
            {recording ? <button onClick={cancelExport}>取消导出</button> :
              <button className="film-save" disabled={busy || !format} onClick={() => void play(shots, portrait, 0, true)}>导出{format?.extension.toUpperCase() ?? "视频"} ↓</button>}
          </div>
          <progress value={time} max={total} aria-label="电影进度" />
          <p role="status">{format ? format.label + "　" : "当前浏览器仅支持预览。"}{message || (recording ? "正在实时录制，请保持页面可见" :
            "照片仅在本机处理，关闭后清除本次编辑。片尾连线为示意航线。")}</p>
        </section>
        <aside>
          <div className="film-row">
            <h3>分镜 · {shots.length} 站</h3>
            <button disabled={busy} onClick={() => {
              const next = [...shots].sort(chronological);
              edit(next, next.indexOf(current));
            }}>按日期排序</button>
          </div>
          <fieldset disabled={busy}>
            <div className="film-list">
              {shots.map((shot, i) => <button key={i} aria-pressed={selected === i}
                onClick={() => { setSelected(i); void play(shots, portrait, i); }}>
                <small>{String(i+1).padStart(2, "0")}</small>
                <strong>{shot.province}</strong>
                <span>{status !== "edited" && active === i ? "● " : ""}{shot.date || "日期未定"}</span>
              </button>)}
            </div>
            <div className="film-row film-order">
              <button disabled={!selected} onClick={() => move(-1)}>上移</button>
              <button disabled={selected === shots.length-1} onClick={() => move(1)}>下移</button>
              <button disabled={shots.length === 1} onClick={() =>
                edit(shots.filter((_, i) => i !== selected), Math.min(selected, shots.length-2))}>移除</button>
              <button onClick={() => edit([...shots, makeShot(LANDMARK_PROVINCES.find(p => !shots.some(s => s.province === p)) ?? "北京市")], shots.length)}>＋ 加站</button>
            </div>
            <div className="film-fields" onFocus={() => { if (status === "playing") toggle(); }}>
              <label>第 {selected + 1} 站
                <select value={current.province} onChange={event => {
                  const next = makeShot(event.target.value as LandmarkProvince);
                  replace(current.photo?.url.startsWith("blob:") && !current.photo.localId ? { ...next, photo: current.photo, date: current.date } : next);
                }}>
                  {LANDMARK_PROVINCES.map(p => <option key={p}>{p}</option>)}
                </select>
              </label>
              <label>日期<input value={current.date} maxLength={10} placeholder="年-月-日" onChange={e => replace({ ...current, date: e.target.value })} /></label>
              <label>字幕<input value={current.caption} maxLength={24} onChange={e => replace({ ...current, caption: e.target.value })} /></label>
              <label>影像<select value={current.photo?.url ?? ""} onChange={e => {
                const photo = photos.find(item => item.url === e.target.value) || null;
                replace({ ...current, photo, date: photo?.date || current.date });
              }}>
                <option value="">地标插画</option>
                {current.photo?.url.startsWith("blob:") && !current.photo.localId && <option value={current.photo.url}>{current.photo.title}</option>}
                {photos.map(p => <option key={p.url} value={p.url}>{p.title} · {p.date}</option>)}
              </select></label>
              <label className="film-import">＋ 从本机选照片
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) void importPhoto(file);
                  e.target.value = "";
                }} />
              </label>
            </div>
            <p>照片缺失时会显示注明来源的示意插画。点击站点可从该站预览。</p>
          </fieldset>
        </aside>
      </div>
    </dialog>
  );
}
