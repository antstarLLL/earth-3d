"use client";

type TerrainExaggerationControlProps = {
  visible: boolean;
  value: number;
  onChange: (value: number) => void;
};

const EXAGGERATION_OPTIONS = [1, 2, 4, 8];

export default function TerrainExaggerationControl({
  visible,
  value,
  onChange,
}: TerrainExaggerationControlProps) {
  if (!visible) return null;

  return (
    <div className="terrain-exaggeration">
      <span className="terrain-exaggeration__label">地形夸张</span>
      <div className="terrain-exaggeration__options">
        {EXAGGERATION_OPTIONS.map((opt) => (
          <button
            key={opt}
            className={`terrain-exaggeration__btn ${
              value === opt ? "terrain-exaggeration__btn--active" : ""
            }`}
            onClick={() => onChange(opt)}
          >
            {opt}x
          </button>
        ))}
      </div>
    </div>
  );
}
