const seasons = [
  ["original", "原景", "原景", "#eac88b"],
  ["spring", "春", "春 · 桃花青岚", "#ffb8bc"],
  ["summer", "夏", "夏 · 云涌苍山", "#69e5bc"],
  ["autumn", "秋", "秋 · 层林尽染", "#ffad59"],
  ["winter", "冬", "冬 · 雪落山河", "#9cdfff"],
] as const;

export type MapSeason = typeof seasons[number][0];

function SymbolMark({ season }: { season: MapSeason }) {
  if (season === "original") return null;
  return (
    <svg aria-hidden="true" viewBox="-12 -12 24 24" width="17" height="17"
      fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round" strokeLinecap="round">
      {season === "spring" && Array.from({length: 5}, (_, i) =>
        <path key={i} transform={`rotate(${72*i})`} d="M0 -1Q-6 -6 -2 -10L0 -8L2 -10Q6 -6 0 -1Z"/>)}
      {season === "summer" && <>
        <circle r="4.8" fill="currentColor" fillOpacity=".34"/>
        {Array.from({length: 8}, (_, i) => <path key={i} transform={`rotate(${45*i})`} d="M0 -8V-10.5"/>)}
      </>}
      {season === "autumn" && <path d="M0 11V6L-7 7L-6 4L-11 0L-8 -1L-9 -5L-4 -3L-5 -8L-2 -6L0 -11L2 -6L5 -8L4 -3L9 -5L8 -1L11 0L6 4L7 7L0 6Z"/>}
      {season === "winter" && Array.from({length: 6}, (_, i) =>
        <path key={i} transform={`rotate(${60*i})`} d="M0 0V-10M-3 -8L0 -5L3 -8" />)}
    </svg>
  );
}

export default function SeasonPicker({ value, onChange }: {
  value: MapSeason;
  onChange: (season: MapSeason) => void;
}) {
  return <div className="map-seasons" role="group" aria-label="山河四季">
    {seasons.map(([id, label, title, tint]) =>
      <button key={id} type="button" aria-pressed={value === id} title={title}
        style={{ color: tint }} onClick={() => onChange(id)}>
        <SymbolMark season={id} />{label}
      </button>
    )}
    <select aria-label="山河四季" value={value} onChange={e=>onChange(e.target.value as MapSeason)}>
      {seasons.map(([id, label]) => <option key={id} value={id}>{id === "original" ? "四季" : label + "景"}</option>)}
    </select>
  </div>;
}
