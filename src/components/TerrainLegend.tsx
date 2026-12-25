type TerrainLegendProps = {
  visible?: boolean;
};

const LEGEND_ITEMS = [
  { color: "#f6f2e8", label: "冰川雪线", range: "6500m+" },
  { color: "#7d6b61", label: "高山岩脊", range: "4500m" },
  { color: "#ae9663", label: "高原台地", range: "2500m" },
  { color: "#457a4f", label: "丘陵河谷", range: "800m" },
  { color: "#14404d", label: "滨海平原", range: "0m" },
  { color: "#68d4e8", label: "水系河湖", range: "HYDRO" },
];

export function TerrainLegend({ visible = true }: TerrainLegendProps) {
  if (!visible) return null;

  return (
    <div className="terrain-legend">
      <div className="terrain-legend__title">
        <span>高程色谱</span>
        <span className="terrain-legend__tag">GPU DEM</span>
      </div>
      <div className="terrain-legend__ramp" aria-hidden="true" />
      <div className="terrain-legend__items">
        {LEGEND_ITEMS.map((item) => (
          <div className="terrain-legend__item" key={item.label}>
            <span
              className="terrain-legend__color"
              style={{ background: item.color }}
            />
            <span className="terrain-legend__label">{item.label}</span>
            <span className="terrain-legend__range">{item.range}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default TerrainLegend;
