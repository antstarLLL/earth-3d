"use client";

import Image from "next/image";

type TransitionVeilProps = {
  active: boolean;
  label: string;
  dragon: boolean;
};

function DragonSeal() {
  return (
    <div className="dragon-seal">
      <svg className="dragon-seal__dial" viewBox="-300 -300 600 600" fill="none" stroke="currentColor">
        <circle r="269" strokeOpacity=".34" strokeWidth=".7" />
        <circle r="263" strokeDasharray="1 4" pathLength="1200" strokeWidth="4" strokeOpacity=".5" />
        <circle r="255" strokeDasharray="49 11" pathLength="720" />
        <circle r="245" strokeOpacity=".4" strokeWidth=".6" />
        {Array.from({ length: 12 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 30})`}>
            <path d="M-13 -255Q-5 -254 0 -265Q5 -254 13 -255L0 -248Z" fill="#0b202a" />
            <path d="M0 -260L3 -255L0 -251L-3 -255Z" fill="currentColor" stroke="none" />
            <path d="M0 -271V-279M-6 -272L0 -284L6 -272" strokeWidth=".7" />
            <circle cy="-237" r="1.3" fill="currentColor" />
          </g>
        ))}
      </svg>
      <div className="dragon-seal__crest">
        <Image
          src="/assets/textures/loong-crest.png"
          alt=""
          width={1254}
          height={1254}
          loading="eager"
          sizes="(max-aspect-ratio: 3/4) 67vw, 51vh"
        />
      </div>
    </div>
  );
}

export default function TransitionVeil({ active, label, dragon }: TransitionVeilProps) {
  return (
    <div
      className={`transition-veil${dragon ? " transition-veil--dragon" : ""}${active ? " transition-veil--active" : ""}`}
      aria-hidden="true"
    >
      {dragon ? (
        <DragonSeal />
      ) : (
        <>
          <div className="transition-veil__bloom" />
          <div className="transition-veil__ring" />
          <div className="transition-veil__ring transition-veil__ring--outer" />
        </>
      )}
      <p className="transition-veil__label">
        {!dragon && <span className="transition-veil__mark">✦</span>}
        <span>{label}</span>
      </p>
    </div>
  );
}
