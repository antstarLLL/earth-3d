"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import AtlasIcon from "@/components/AtlasIcon";
import places from "@/data/localPhotoPlaces.json";
import { PROVINCE_ADCODE_MAP } from "@/lib/provinceAdcodes";
import { archive, getLocalPhotos, loadLocalPhotos, useArchiveVersion } from "@/lib/travelArchive";
import "@/styles/local-photos.css";

type LocalPhotosProps = {
  onClose: () => void;
  province: string | null;
  city?: string | null;
};

const cityIndex: Record<string, string[][]> = places;
const provinces = Object.entries(PROVINCE_ADCODE_MAP);

function today() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function storageMessage(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "QuotaExceededError") return "浏览器照片库空间不足。请删除部分已导入照片后重试。";
    if (error.name === "SecurityError" || error.name === "InvalidStateError") return "当前浏览器无法访问本机照片库。";
    return "无法访问本机照片库，请重试。";
  }
  return error instanceof Error ? error.message : "无法访问本机照片库，请重试。";
}

export default function LocalPhotos({ onClose, province, city }: LocalPhotosProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [provinceName, setProvince] = useState(province && PROVINCE_ADCODE_MAP[province] ? province : "");
  const [cityName, setCity] = useState(city ?? "");
  const [date, setDate] = useState(today);
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [issues, setIssues] = useState<string[]>([]);
  const [working, setWorking] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const version = useArchiveVersion();
  const photos = version ? getLocalPhotos() : [];
  const provinceCode = PROVINCE_ADCODE_MAP[provinceName] ?? "";
  const regions = cityIndex[provinceCode] ?? [];
  const selectedCity = regions.find(([name]) => name === cityName);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    let active = true;
    void loadLocalPhotos().then(() => {
      if (active) setLoading(false);
    }).catch((error) => {
      if (!active) return;
      setLoadError(storageMessage(error));
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const reload = async () => {
    setLoadError("");
    setLoading(true);
    try {
      await loadLocalPhotos();
    } catch (error) {
      setLoadError(storageMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedCity || !date || !files.length || working) return;
    const [, cityCode] = selectedCity;
    setWorking(true);
    setNotice("");
    setIssues([]);
    try {
      const result = await archive.storage.save(files, {
        province: provinceName,
        provinceCode,
        city: cityName,
        cityCode,
        date,
      });
      if (result.saved) {
        setNotice(`已保存 ${result.saved} 张照片。`);
        setFiles([]);
        if (picker.current) picker.current.value = "";
      }
      setIssues(result.rejected);
    } catch (error) {
      setIssues([storageMessage(error)]);
    } finally {
      setWorking(false);
    }
  };

  const remove = async (id: string) => {
    setWorking(true);
    setNotice("");
    setIssues([]);
    try {
      await archive.storage.remove(id);
      setConfirmId(null);
      setNotice("已从照片库删除照片。");
    } catch (error) {
      setIssues([storageMessage(error)]);
    } finally {
      setWorking(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="local-photos"
      aria-labelledby="local-photos-heading"
      onCancel={(event) => {
        event.preventDefault();
        if (!working) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}
      onClick={(event) => {
        if (event.target === dialog.current && !working) onClose();
      }}
    >
      <header className="local-photos__head">
        <div>
          <h2 id="local-photos-heading">本机照片</h2>
          <p>照片保存在当前浏览器，并添加到对应城市的旅行记录。</p>
        </div>
        <button type="button" className="local-photos__close" aria-label="关闭本机照片" onClick={onClose} disabled={working}>
          <AtlasIcon name="x" />
        </button>
      </header>

      <form className="local-photos__form" onSubmit={save}>
        <div className="local-photos__fields">
          <label>
            省级地区
            <select value={provinceName} disabled={working} required onChange={(event) => {
              setProvince(event.target.value);
              setCity("");
            }}>
              <option value="">选择省级地区</option>
              {provinces.map(([name]) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <label>
            城市或区县
            <select value={selectedCity ? cityName : ""} onChange={(event) => setCity(event.target.value)} disabled={!regions.length || working} required>
              <option value="">选择城市或区县</option>
              {regions.map(([name, code]) => <option key={code || name} value={name}>{name}</option>)}
            </select>
          </label>
          <label>
            拍摄日期
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} disabled={working} min="0001-01-01" max="9999-12-31" required />
          </label>
        </div>
        <div className="local-photos__actions">
          <label className="local-photos__picker">
            <span>选择照片 <small>JPEG、PNG、WebP，可多选</small></span>
            <input ref={picker} aria-label="选择照片" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" multiple disabled={working} onChange={(event) => {
              setFiles(Array.from(event.target.files ?? []));
              setIssues([]);
              setNotice("");
            }} />
          </label>
          <button className="local-photos__save" type="submit" disabled={working || loading || Boolean(loadError) || !selectedCity || !date || !files.length}>
            {working ? "处理中…" : files.length ? `保存 ${files.length} 张照片` : "保存照片"}
          </button>
        </div>
        {notice && <p className="local-photos__notice" role="status">{notice}</p>}
        {issues.length > 0 && <ul className="local-photos__error" role="alert">
          {issues.map((issue, index) => <li key={`${index}-${issue}`}>{issue}</li>)}
        </ul>}
      </form>

      <section className="local-photos__library" aria-labelledby="local-photos-library">
        <header>
          <h3 id="local-photos-library">已导入的照片</h3>
          {!loading && !loadError && <span>{photos.length} 张</span>}
        </header>
        {loading && <p className="local-photos__empty" role="status">正在读取照片库…</p>}
        {loadError && <p className="local-photos__error" role="alert">
          {loadError} <button type="button" onClick={reload}>重试</button>
        </p>}
        {!loading && !loadError && photos.length === 0 && <p className="local-photos__empty">还没有导入照片。</p>}
        {photos.length > 0 && <ul className="local-photos__list">
          {photos.map((photo) => (
            <li key={photo.localId}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt="" loading="lazy" />
              <div className="local-photos__item">
                <strong title={photo.fileName}>{photo.title}</strong>
                <p>{photo.location} <span>·</span> <time dateTime={photo.date}>{photo.date}</time></p>
                {confirmId === photo.localId && <p className="local-photos__confirm" role="status">从照片库删除这张照片？</p>}
              </div>
              {confirmId === photo.localId ? (
                <div className="local-photos__confirm-actions">
                  <button type="button" onClick={() => setConfirmId(null)} disabled={working}>取消</button>
                  <button type="button" className="local-photos__danger" onClick={() => remove(photo.localId)} disabled={working}>确认删除</button>
                </div>
              ) : (
                <button type="button" className="local-photos__delete" aria-label={`删除 ${photo.title}`} onClick={() => setConfirmId(photo.localId)} disabled={working}>删除</button>
              )}
            </li>
          ))}
        </ul>}
      </section>
    </dialog>
  );
}
