export function filmFormat() {
  if (typeof MediaRecorder === "undefined" || !HTMLCanvasElement.prototype.captureStream) return null;
  // A bare MP4 container does not guarantee H.264. Request AVC explicitly.
  return [
    { mime: "video/mp4;codecs=avc1.42E01F", extension: "mp4", label: "MP4 · H.264" },
    { mime: "video/mp4;codecs=avc1", extension: "mp4", label: "MP4 · H.264" },
    { mime: "video/webm;codecs=vp8", extension: "webm", label: "WebM · VP8" },
  ].find(format => MediaRecorder.isTypeSupported(format.mime)) ?? null;
}

export function recordFilm(canvas: HTMLCanvasElement, complete: (error?: string) => void) {
  const format = filmFormat();
  if (!format) throw new Error("当前浏览器不支持 H.264 或 VP8 录制，请更换浏览器导出");
  const mimeType = format.mime;
  const stream = canvas.captureStream(30);
  const release = () => stream.getTracks().forEach(track => track.stop());
  const chunks: Blob[] = [];
  let save = false, cancelled = false;
  try {
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 });
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      release();
      if (cancelled) return;
      if (!save || !chunks.length) {
        complete("录制中断，请重新导出");
        return;
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob(chunks, { type: mimeType }));
      link.download = "山河影记-" + (canvas.width > canvas.height ? "横屏" : "竖屏") + "." + format.extension;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
      complete();
    };
    recorder.onerror = () => { save = false; };
    recorder.start();
    return (download: boolean) => {
      cancelled = !download;
      save = download;
      if (recorder.state !== "inactive") recorder.stop();
    };
  } catch (error) {
    release();
    throw error;
  }
}
