export default function GlobeLegend() {
  return (
    <div className="pointer-events-none absolute bottom-4 left-4 z-20 rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-[11px] text-slate-300/90 backdrop-blur">
      <p className="mb-1.5 font-medium text-cyan-200/80">操作说明</p>
      <ul className="space-y-1">
        <li className="flex items-center gap-2">
          <span className="text-base">🖱️</span>
          <span>拖拽旋转地球</span>
        </li>
        <li className="flex items-center gap-2">
          <span className="text-base">🔍</span>
          <span>滚轮缩放</span>
        </li>
        <li className="flex items-center gap-2">
          <span className="text-base">👆</span>
          <span>悬停高亮 · 点击选国</span>
        </li>
      </ul>
    </div>
  );
}
