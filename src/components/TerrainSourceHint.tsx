type TerrainSourceHintProps = {
  visible?: boolean;
  source?: string;
};

export function TerrainSourceHint({
  visible = true,
  source,
}: TerrainSourceHintProps) {
  if (!visible || !source) return null;

  return (
    <div className="terrain-source-hint">
      <span className="terrain-source-hint__dot" aria-hidden="true" />
      <span className="terrain-source-hint__text">{source}</span>
    </div>
  );
}

export default TerrainSourceHint;
