"use client";
import { useState } from "react";

const GUIDE_CARDS = [
  {
    id: "1",
    title: "默认状态（全国概览）",
    image: "/assets/previews/china-default.png",
  },
  {
    id: "2",
    title: "鼠标悬停省份（高亮效果）",
    image: "/assets/previews/china-hover.png",
  },
  {
    id: "3",
    title: "点击省份（抬升效果）",
    image: "/assets/previews/china-selected.png",
  },
  {
    id: "4",
    title: "信息面板弹出（可自定义内容）",
    image: "/assets/previews/china-popup.png",
  },
] as const;

type RightGuideCardsProps = {
  visible: boolean;
};

export default function RightGuideCards({ visible }: RightGuideCardsProps) {
  const [failedSet, setFailedSet] = useState<Record<string, boolean>>({});
  if (!visible) return null;
  return (
    <aside className="china-guide-cards" aria-label="中国模式说明卡">
      {GUIDE_CARDS.map((card) => (
        <article key={card.id} className="china-guide-card">
          <div className="china-guide-card__head">
            <span className="china-guide-card__index">{card.id}</span>
            <h3 className="china-guide-card__title">{card.title}</h3>
          </div>
          <div className="china-guide-card__preview">
            <div className="china-guide-card__preview-fallback">
              <span>Preview</span>
            </div>
            {!failedSet[card.id] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={card.image}
                alt={card.title}
                onError={() =>
                  setFailedSet((prev) => ({
                    ...prev,
                    [card.id]: true,
                  }))
                }
              />
            )}
          </div>
        </article>
      ))}
    </aside>
  );
}
