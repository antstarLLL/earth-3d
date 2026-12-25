export type PosterStop = {
  provinceName: string;
  lastVisit: string | null;
  photoCount: number;
  cityCount: number;
};

/**
 * Synthesizes and downloads a luxury museum-grade PNG Travel Footprint Poster
 * ("天枢 · 个人山河足迹长卷") entirely on the client canvas.
 */
export function downloadTravelFootprintPoster(stops: PosterStop[], totalPhotos: number): void {
  const width = 1080;
  const height = 1440;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Obsidian celestial gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, "#081022");
  bg.addColorStop(0.55, "#050914");
  bg.addColorStop(1, "#0b1628");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Delicate ambient glow halos
  const goldGlow = ctx.createRadialGradient(width * 0.25, height * 0.18, 20, width * 0.25, height * 0.18, 520);
  goldGlow.addColorStop(0, "rgba(232, 198, 130, 0.16)");
  goldGlow.addColorStop(1, "rgba(232, 198, 130, 0)");
  ctx.fillStyle = goldGlow;
  ctx.fillRect(0, 0, width, height);

  const jadeGlow = ctx.createRadialGradient(width * 0.78, height * 0.76, 20, width * 0.78, height * 0.76, 560);
  jadeGlow.addColorStop(0, "rgba(104, 212, 232, 0.14)");
  jadeGlow.addColorStop(1, "rgba(104, 212, 232, 0)");
  ctx.fillStyle = jadeGlow;
  ctx.fillRect(0, 0, width, height);

  // Precision double gold border
  ctx.strokeStyle = "rgba(232, 198, 130, 0.45)";
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, width - 84, height - 84);
  ctx.strokeStyle = "rgba(232, 198, 130, 0.16)";
  ctx.lineWidth = 1;
  ctx.strokeRect(56, 56, width - 112, height - 112);

  // Eyebrow & Title
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(232, 198, 130, 0.85)";
  ctx.font = "600 22px 'Segoe UI', 'Microsoft YaHei', sans-serif";
  ctx.fillText("✦  TIANSHU · PERSONAL ATLAS  ✦", width / 2, 136);

  ctx.fillStyle = "#f7e7c2";
  ctx.font = "700 84px 'Microsoft YaHei', serif";
  ctx.fillText("天枢 · 山河足迹志", width / 2, 248);

  ctx.fillStyle = "rgba(200, 214, 232, 0.78)";
  ctx.font = "400 28px 'Microsoft YaHei', sans-serif";
  ctx.fillText(`行迹遍及 ${stops.length} 个省区 · 典藏影像 ${totalPhotos} 张`, width / 2, 312);

  // Divider
  ctx.strokeStyle = "rgba(232, 198, 130, 0.35)";
  ctx.beginPath();
  ctx.moveTo(180, 362);
  ctx.lineTo(width - 180, 362);
  ctx.stroke();

  // Timeline stops
  const startY = 445;
  const rowGap = Math.min(118, Math.max(78, 760 / Math.max(1, stops.length)));

  ctx.beginPath();
  ctx.strokeStyle = "rgba(104, 212, 232, 0.36)";
  ctx.lineWidth = 2;
  ctx.moveTo(220, startY);
  ctx.lineTo(220, startY + (Math.max(1, stops.length) - 1) * rowGap);
  ctx.stroke();

  stops.slice(0, 8).forEach((stop, i) => {
    const y = startY + i * rowGap;
    ctx.beginPath();
    ctx.fillStyle = "#e8c682";
    ctx.arc(220, y, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = "#f6efe2";
    ctx.font = "600 38px 'Microsoft YaHei', sans-serif";
    ctx.fillText(stop.provinceName.replace(/省|市|自治区|特别行政区/g, ""), 270, y + 12);

    ctx.fillStyle = "rgba(104, 212, 232, 0.85)";
    ctx.font = "400 24px 'Microsoft YaHei', sans-serif";
    ctx.fillText(
      `${stop.lastVisit ?? "记录留存"}  ·  ${stop.cityCount} 座城市  ·  ${stop.photoCount} 张影像`,
      270,
      y + 48,
    );
  });

  // Footer
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(232, 198, 130, 0.62)";
  ctx.font = "400 22px 'Microsoft YaHei', sans-serif";
  ctx.fillText("天枢 · TIANSHU — 寰宇星图与立体山河沙盘", width / 2, height - 102);

  const link = document.createElement("a");
  link.download = `tianshu-footprint-${new Date().toISOString().slice(0, 10)}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
