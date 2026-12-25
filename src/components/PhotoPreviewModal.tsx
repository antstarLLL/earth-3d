"use client";

import { useEffect, useMemo, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useLocalPhotoSource } from "@/lib/travelArchive";
import { getScenicArtworkUrl } from "@/utils/photoArtwork";

export type VaultPhoto = {
  url: string;
  localId?: string;
  title: string;
  date: string;
  location: string;
};

type PhotoPreviewModalProps = {
  visible: boolean;
  photos: VaultPhoto[];
  currentIndex: number;
  originRect?: DOMRect | null;
  transitionSeed?: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
};

export default function PhotoPreviewModal({
  visible,
  photos,
  currentIndex,
  originRect,
  transitionSeed,
  onClose,
  onPrev,
  onNext,
}: PhotoPreviewModalProps) {
  useEffect(() => {
    if (!visible) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
      if (event.key === "ArrowLeft") onPrev();
      if (event.key === "ArrowRight") onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, onClose, onNext, onPrev]);

  const flightStyle = useMemo(() => {
    if (!originRect || typeof window === "undefined") return undefined;
    const endWidth = Math.min(window.innerWidth * 0.62, 860);
    const endHeight = Math.min(window.innerHeight * 0.74, 680);
    const endLeft = (window.innerWidth - endWidth) / 2 - 110;
    const endTop = (window.innerHeight - endHeight) / 2;
    return {
      "--start-left": `${originRect.left}px`,
      "--start-top": `${originRect.top}px`,
      "--start-width": `${originRect.width}px`,
      "--start-height": `${originRect.height}px`,
      "--end-left": `${Math.max(endLeft, 24)}px`,
      "--end-top": `${Math.max(endTop, 24)}px`,
      "--end-width": `${endWidth}px`,
      "--end-height": `${endHeight}px`,
    } as CSSProperties;
  }, [originRect]);

  const photo = photos[currentIndex] ?? photos[0];
  const source = useLocalPhotoSource(visible ? photo : undefined);
  if (!visible || !photo) return null;
  const showFlight = !!originRect && !!transitionSeed;
  const fallbackSrc = getScenicArtworkUrl(photo.title, photo.location, photo.date);

  return createPortal(
    <div role="dialog" aria-label="照片预览" className="photo-modal" onClick={onClose}>
      {showFlight && flightStyle ? (
        <div key={transitionSeed} className="photo-modal__flight" style={flightStyle}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo.url}
            alt={photo.title}
            onError={(event) => {
              if (event.currentTarget.dataset.fallbackApplied) return;
              event.currentTarget.dataset.fallbackApplied = "1";
              event.currentTarget.src = fallbackSrc;
            }}
          />
        </div>
      ) : null}
      <div className="photo-modal__dialog" onClick={(e) => e.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={photo.url}
          src={source ?? photo.url}
          alt={photo.title}
          className="photo-modal__image"
          onError={(event) => {
            if (event.currentTarget.dataset.fallbackApplied) return;
            event.currentTarget.dataset.fallbackApplied = "1";
            event.currentTarget.src = fallbackSrc;
          }}
        />
        <aside className="photo-modal__meta">
          <div className="photo-modal__meta-top">
            <span className="photo-modal__eyebrow">旅行影像</span>
            <button
              type="button"
              className="photo-modal__close"
              onClick={onClose}
              aria-label="关闭预览"
            >
              ✕
            </button>
          </div>
          <h4>{photo.title}</h4>
          <p className="photo-modal__loc">{photo.location}</p>
          <p className="photo-modal__date">{photo.date}</p>
          <div className="photo-modal__counter">
            {currentIndex + 1} / {photos.length} · ← → 切换 · ESC 关闭
          </div>
        </aside>
        {photos.length > 1 && (
          <>
            <button
              type="button"
              className="photo-modal__nav photo-modal__nav--prev"
              onClick={onPrev}
              aria-label="上一张"
            >
              ‹
            </button>
            <button
              type="button"
              className="photo-modal__nav photo-modal__nav--next"
              onClick={onNext}
              aria-label="下一张"
            >
              ›
            </button>
          </>
        )}
      </div>
    </div>, document.body
  );
}
