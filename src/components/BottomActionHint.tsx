"use client";

type BottomActionHintProps = {
  visible: boolean;
  isProvince?: boolean;
};

export default function BottomActionHint({
  visible,
  isProvince = false,
}: BottomActionHintProps) {
  if (!visible) return null;
  const hints = [
    { key: "DRAG", text: "立体旋转" },
    { key: "RIGHT", text: "平移" },
    { key: "WHEEL", text: "缩放" },
    { key: "CLICK", text: isProvince ? "城市影像" : "展开省份" },
  ];
  return (
    <div className="china-bottom-hint" role="note">
      {hints.map((item) => (
        <div key={item.text} className="china-bottom-hint__item">
          <span className="action-hint__key">{item.key}</span>
          <span>{item.text}</span>
        </div>
      ))}
    </div>
  );
}
