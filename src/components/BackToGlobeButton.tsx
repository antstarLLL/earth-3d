"use client";

type BackToGlobeButtonProps = {
  visible: boolean;
  disabled?: boolean;
  onClick: () => void;
};

export default function BackToGlobeButton({
  visible,
  disabled,
  onClick,
}: BackToGlobeButtonProps) {
  if (!visible) return null;

  return (
    <button
      type="button"
      className="back-to-globe-btn"
      onClick={onClick}
      disabled={disabled}
    >
      <span aria-hidden="true">←</span>
      <span>返回全球</span>
    </button>
  );
}
