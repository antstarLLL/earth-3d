// Decorative SVGs live in the controls, outside the WebGL canvas and movie export.
export function SummitMark() {
  return <svg className="summit-mark" viewBox="0 0 56 52" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path opacity=".56" d="M8 32A21 21 0 0 1 35 6m10 8a21 21 0 0 1 3 19M17 44q10 5 22-1" />
      <path d="m4 38 15-20 6 7 7-12 17 24-17-15-4 10-8-7-4 8" />
      <path d="M1 41c14-10 24 5 46-11" stroke="#8dd9cb" strokeWidth="2.3" />
    </g>
    <g fill="#ffcf87">
      <path className="compass-star" d="M40 1l1.5 6.5L48 9l-6.5 1.5L40 17l-1.5-6.5L32 9l6.5-1.5z" />
      <circle cx="14" cy="15" r="1.6" /><circle cx="49" cy="22" r="1" />
    </g>
  </svg>;
}

export function SearchContours() {
  return <svg className="search-contours" viewBox="0 0 126 54" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth=".85">
      {Array.from({ length: 8 }, (_, i) => <path key={i} transform={`translate(${i*7} ${i*2})`}
        d="M8 61C6 28 35 51 50 23S67 6 81 1s13-18 30-22" />)}
    </g>
    <g fill="#258b80"><circle cx="51" cy="35" r="2" /><circle cx="70" cy="18" r="1.3" /></g>
    <circle className="contour-signal" cx="51" cy="35" r="5.5" fill="none" stroke="#258b80" />
  </svg>;
}

export function PostRoute() {
  return <svg className="post-route" viewBox="0 0 134 65" aria-hidden="true">
    <g stroke="#347569" fill="none" strokeLinecap="round">
      <path d="M5 52C34 59 24 23 56 30S82 58 67 51 61 21 105 18" strokeWidth="1.45" strokeDasharray="3 5" />
      <circle cx="6" cy="52" r="4" />
      <g className="paper-plane" strokeLinejoin="round" strokeWidth="1.45">
        <path d="m95 12 34-9-15 28-4-12Z" fill="#bcdacf" />
        <path d="m110 19 19-16-23 13-2 9 6-6" fill="#faf9f4" />
      </g>
    </g>
    <g fill="#d0744a"><circle cx="6" cy="52" r="1.8" /><circle cx="91" cy="40" r="1.4" />
      <path className="compass-star" d="m43 9 1.4 5.6L50 16l-5.6 1.4L43 23l-1.4-5.6L36 16l5.6-1.4Z" />
    </g>
  </svg>;
}

export function MountainPrint() {
  return <svg className="mountain-print" viewBox="0 0 100 50" aria-hidden="true">
    <circle className="print-sun" cx="70" cy="16" r="8.5" fill="#ffcb7e" />
    <path fill="#fff" opacity=".75" d="M40 19h23l7 1H40zm34-7h24v1H71z" />
    <path fill="#8dbfb7" d="M0 50 17 42 28 31 37 34 53 16 62 25 67 23 75 29 85 20 91 23 100 14v36Z" />
    <path fill="#edf9ef" d="m40 31 13-15 9 9-7-4 1 5-4-4-5 6 1-4Z" />
    <path fill="#478e8d" d="m12 50 26-12 6 2 15-9 8 3 12-7 5 2 9-8 7 4v25Z" />
    <path fill="#225f63" d="M33 50q15-7 32-8L86 32l3 1 11-6v23Z" />
    <path d="M48 50c12-10 28-3 31-8s-8-2-6-5l7-4" fill="none" stroke="#dfefe0" strokeWidth="1.2" />
    <path d="M27 17q3-.5 5 2 1-3 5-4m2-5q2-.2 3.5 1.5Q44 9 46 9" stroke="#34655f" strokeLinecap="round" fill="none" />
  </svg>;
}

// Small, offset groups of light. The staggered delays keep nearby points independent.
export function Fireflies() {
  return <span className="ui-fireflies" aria-hidden="true">
    <i /><i /><i /><i /><i /><i /><i />
  </span>;
}
