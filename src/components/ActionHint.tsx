"use client";

type ActionHintProps = {
  onEnterChina?: () => void;
};

const HINTS = [
  { key: "DRAG", text: "旋转地球" },
  { key: "WHEEL", text: "缩放轨道" },
  { key: "CLICK", text: "查看国家" },
] as const;

export default function ActionHint({ onEnterChina }: ActionHintProps) {
  return (
    <div className="globe-bottom-dock">
      <div className="action-hint" role="note">
        {HINTS.map((h) => (
          <div key={h.text} className="action-hint__item">
            <span className="action-hint__key">{h.key}</span>
            <span>{h.text}</span>
          </div>
        ))}
      </div>
      {onEnterChina && (
        <button
          type="button"
          className="enter-china-cta"
          onClick={onEnterChina}
        >
          <span className="enter-china-cta__spark">✦</span>
          <span>探索中国 3D 版图</span>
          <span className="enter-china-cta__arrow">→</span>
        </button>
      )}
    </div>
  );
}
