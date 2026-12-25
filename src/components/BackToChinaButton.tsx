"use client";

type BackToChinaButtonProps = {
  visible: boolean;
  disabled?: boolean;
  onClick: () => void;
};

export default function BackToChinaButton({
  visible,
  disabled,
  onClick,
}: BackToChinaButtonProps) {
  if (!visible) return null;
  return (
    <button
      type="button"
      className="back-to-china-btn"
      disabled={disabled}
      onClick={onClick}
    >
      <span aria-hidden="true">←</span>
      <span>返回中国</span>
    </button>
  );
}
