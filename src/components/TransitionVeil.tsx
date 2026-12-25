"use client";

type TransitionVeilProps = {
  active: boolean;
  label?: string;
};

export default function TransitionVeil({
  active,
  label = "跃迁至中国立体版图",
}: TransitionVeilProps) {
  return (
    <div
      className={`transition-veil ${active ? "transition-veil--active" : ""}`}
      aria-hidden="true"
    >
      <div className="transition-veil__bloom" />
      <div className="transition-veil__ring" />
      <div className="transition-veil__ring transition-veil__ring--outer" />
      <p className="transition-veil__label">
        <span className="transition-veil__mark">✦</span>
        <span>{label}</span>
      </p>
    </div>
  );
}
