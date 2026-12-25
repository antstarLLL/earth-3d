const paths = {
  stop:"M6 6h12v12H6z",
  target:"M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5M12 12h.1",
  download:"M12 3v12M6 9l6 6 6-6M4 16v4h16v-4",
  rose:'M12 1v4m0 14v4M1 12h4m14 0h4 M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4L12 3Z',

  menu:'M3 5h18M3 12h18M3 19h18',
  search:'M17.2 10.5a6.8 6.8 0 1 1-13.6 0 6.8 6.8 0 1 1 13.6 0M15.5 15.5l5 5',
  next:'m9 5 7 7-7 7',
  right:'M3 12h18m-7-7 7 7-7 7',
  back:'M21 12H3m7-7-7 7 7 7',
  play:'M6 4.5v15l13-7.5Z',
  film:'M2 4h20v16H2zM2 9h20M5 4l3 5m3-5 3 5m3-5 3 5',
  album:'M3 4h18v16H3zM3 16l6-6 6 6 3-3 3 3M16 8h.1',

  layer:'m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  settings:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h5m4 0h9M7 4v4h4V4zM14 10v4h4v-4zM8 16v4h4v-4z',

  compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 8l-2 6-6 2 2-6Z',
  plus:'M4 12h16M12 4v16',
  minus:'M4 12h16',
  x:'M5 5l14 14M19 5 5 19',
  route:'M4 18c-4-6 7-3 7-8 0-3-7 0-5 3 2 4 11-2 12 4m0-4s-4-4-4-7a4 4 0 0 1 8 0c0 3-4 7-4 7ZM18 6h.1M6 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  world:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2Q3 12 12 22Q21 12 12 2',
};

export default function AtlasIcon({ name }: { name: keyof typeof paths }) {
  return <svg className="atlas-icon" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>;
}
