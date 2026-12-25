"use client";

import { useMemo, useState } from "react";
import PhotoPreviewModal, { type VaultPhoto } from "@/components/PhotoPreviewModal";
import { getScenicArtworkUrl } from "@/utils/photoArtwork";

type PhotoGridProps = {
  photos: VaultPhoto[];
};

export default function PhotoGrid({ photos }: PhotoGridProps) {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [originRect, setOriginRect] = useState<DOMRect | null>(null);
  const [transitionSeed, setTransitionSeed] = useState(0);
  const normalized = useMemo(() => photos ?? [], [photos]);

  const openPreview = (index: number, element: HTMLButtonElement) => {
    const img = element.querySelector("img");
    setOriginRect(img?.getBoundingClientRect() ?? null);
    setTransitionSeed((prev) => prev + 1);
    setActiveIndex(index);
    setPreviewOpen(true);
  };

  return (
    <>
      <div className="vault-photo-grid">
        {normalized.map((photo, idx) => (
          <button
            key={`${photo.url}-${idx}`}
            type="button"
            className="vault-photo-grid__item"
            onClick={(event) => openPreview(idx, event.currentTarget)}
            style={{ animationDelay: `${Math.min(idx, 8) * 65}ms` }}
          >
            <div className="vault-photo-grid__thumb">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                loading="lazy" decoding="async"
                src={photo.url}
                alt={photo.title}
                onError={(event) => {
                  const target = event.currentTarget;
                  if (target.dataset.fallbackApplied) return;
                  target.dataset.fallbackApplied = "1";
                  target.src = getScenicArtworkUrl(photo.title, photo.location, photo.date);
                }}
              />
            </div>
            <div className="vault-photo-grid__meta">
              <strong>{photo.title}</strong>
              <span>{photo.location}</span>
              <span className="vault-photo-grid__date">{photo.date}</span>
            </div>
          </button>
        ))}
      </div>
      <PhotoPreviewModal
        visible={previewOpen}
        photos={normalized}
        currentIndex={activeIndex}
        originRect={originRect}
        transitionSeed={transitionSeed}
        onClose={() => setPreviewOpen(false)}
        onPrev={() =>
          setActiveIndex((prev) =>
            prev === 0 ? Math.max(normalized.length - 1, 0) : prev - 1,
          )
        }
        onNext={() =>
          setActiveIndex((prev) =>
            normalized.length ? (prev + 1) % normalized.length : 0,
          )
        }
      />
    </>
  );
}
